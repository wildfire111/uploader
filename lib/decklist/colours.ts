import { frontFace, normaliseCardName } from "./normalise";
import type { DecklistWarning } from "./types";

export type ManaColor = "W" | "U" | "B" | "R" | "G";

export const WUBRG_ORDER: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

export const COLOR_BIT: Record<ManaColor, number> = {
  W: 1 << 0,
  U: 1 << 1,
  B: 1 << 2,
  R: 1 << 3,
  G: 1 << 4,
};

const PROD_SHIFT = 5;
const FIVE_BIT_MASK = 0x1f;

// Compact stored map: card name -> 10-bit mask (lower 5 bits: cost pips WUBRG, upper 5 bits: produced WUBRG)
export type CardColourMap = Record<string, number>;
export type CardColourIndex = Map<string, number>;

export function packColourMask(costMask: number, prodMask: number): number {
  return (costMask & FIVE_BIT_MASK) | ((prodMask & FIVE_BIT_MASK) << PROD_SHIFT);
}

export function unpackCostMask(packed: number): number {
  return packed & FIVE_BIT_MASK;
}

export function unpackProdMask(packed: number): number {
  return (packed >> PROD_SHIFT) & FIVE_BIT_MASK;
}

export function maskToColours(mask: number): ManaColor[] {
  return WUBRG_ORDER.filter((color) => (mask & COLOR_BIT[color]) !== 0);
}

export function coloursToMask(colours: readonly ManaColor[]): number {
  let mask = 0;
  for (const color of colours) {
    mask |= COLOR_BIT[color];
  }
  return mask;
}

export function formatColourCode(colours: readonly ManaColor[]): string {
  return colours.length === 0 ? "Colourless" : colours.join("");
}

function extractSymbolsMask(text: string): number {
  let mask = 0;
  for (const match of text.matchAll(/\{([^}]+)\}/g)) {
    const symbol = match[1].toUpperCase();
    for (const color of WUBRG_ORDER) {
      if (symbol.includes(color)) {
        mask |= COLOR_BIT[color];
      }
    }
  }
  return mask;
}

export function extractManaCostMask(manaCost: string | undefined | null): number {
  if (!manaCost) {
    return 0;
  }
  return extractSymbolsMask(manaCost);
}

const BASIC_LAND_TYPES: readonly [RegExp, ManaColor][] = [
  [/\bPlains\b/, "W"],
  [/\bIsland\b/, "U"],
  [/\bSwamp\b/, "B"],
  [/\bMountain\b/, "R"],
  [/\bForest\b/, "G"],
];

export function extractBasicLandTypeMask(typeLine: string | undefined | null): number {
  if (!typeLine) {
    return 0;
  }
  let mask = 0;
  for (const [pattern, color] of BASIC_LAND_TYPES) {
    if (pattern.test(typeLine)) {
      mask |= COLOR_BIT[color];
    }
  }
  return mask;
}

// Extracts explicit coloured mana symbols ({W}, {U}, {B}, {R}, {G}) that appear in "Add ..."
// clauses of oracle text. Reminder text in parentheses is stripped first so non-producing
// reminder text doesn't interfere. Cards that only say "Add one mana of any color" (e.g. Birds of
// Paradise, City of Brass) add no bits here.
export function extractProducedManaMask(oracleText: string | undefined | null): number {
  if (!oracleText) {
    return 0;
  }
  const withoutReminder = oracleText.replace(/\([^)]*\)/g, "");
  let mask = 0;
  for (const match of withoutReminder.matchAll(/\badd\b([^.;\n]*)/gi)) {
    mask |= extractSymbolsMask(match[1]);
  }
  return mask;
}

export type ScryfallColourCard = {
  name?: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  card_faces?: {
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
  }[];
};

export function extractCardColourMask(card: ScryfallColourCard): number {
  let costMask = extractManaCostMask(card.mana_cost);
  let prodMask =
    extractBasicLandTypeMask(card.type_line) | extractProducedManaMask(card.oracle_text);

  if (Array.isArray(card.card_faces)) {
    for (const face of card.card_faces) {
      costMask |= extractManaCostMask(face.mana_cost);
      prodMask |=
        extractBasicLandTypeMask(face.type_line) | extractProducedManaMask(face.oracle_text);
    }
  }

  return packColourMask(costMask, prodMask);
}

export function buildCardColourIndex(map: CardColourMap): CardColourIndex {
  const index: CardColourIndex = new Map();
  for (const [name, mask] of Object.entries(map)) {
    if (typeof mask !== "number" || mask === 0) {
      continue;
    }
    const key = normaliseCardName(name);
    index.set(key, mask);
    const front = frontFace(name);
    if (front !== key && !index.has(front)) {
      index.set(front, mask);
    }
  }
  return index;
}

// Included colours = union of mana cost pips across castable cards, where a card is castable only
// when every colour in its mana cost is among the explicit coloured mana the deck can produce.
// If a card is missing any of its colours (e.g. Atraxa with no black source), it doesn't count
// for any of its colours.
export function detectDeckColours(
  cards: readonly { name: string }[],
  colourIndex: CardColourIndex
): ManaColor[] {
  const masks: number[] = [];
  let totalProdMask = 0;
  for (const card of cards) {
    const packed =
      colourIndex.get(normaliseCardName(card.name)) ?? colourIndex.get(frontFace(card.name));
    if (packed === undefined) {
      continue;
    }
    masks.push(packed);
    totalProdMask |= unpackProdMask(packed);
  }

  let includedMask = 0;
  for (const packed of masks) {
    const costMask = unpackCostMask(packed);
    if ((costMask & totalProdMask) === costMask) {
      includedMask |= costMask;
    }
  }
  return maskToColours(includedMask);
}

// Guilds (with common spellings), Alara shards, Tarkir wedges, and Ikoria triomes.
const NAMED_COLOUR_COMBINATIONS: Readonly<Record<string, readonly ManaColor[]>> = {
  // Guilds
  azorius: ["W", "U"],
  azorious: ["W", "U"],
  dimir: ["U", "B"],
  rakdos: ["B", "R"],
  gruul: ["R", "G"],
  selesnya: ["W", "G"],
  orzhov: ["W", "B"],
  izzet: ["U", "R"],
  golgari: ["B", "G"],
  boros: ["W", "R"],
  simic: ["U", "G"],
  // Shards
  bant: ["W", "U", "G"],
  esper: ["W", "U", "B"],
  grixis: ["U", "B", "R"],
  jund: ["B", "R", "G"],
  naya: ["W", "R", "G"],
  // Wedges
  abzan: ["W", "B", "G"],
  jeskai: ["W", "U", "R"],
  sultai: ["U", "B", "G"],
  mardu: ["W", "B", "R"],
  temur: ["U", "R", "G"],
  // Ikoria triomes
  indatha: ["W", "B", "G"],
  ketria: ["U", "R", "G"],
  raugrin: ["W", "U", "R"],
  savai: ["W", "B", "R"],
  zagoth: ["U", "B", "G"],
};

const NAMED_PATTERN = new RegExp(
  `\\b(${Object.keys(NAMED_COLOUR_COMBINATIONS).join("|")})\\b`,
  "gi"
);

// Matches either slash-separated colour letters (e.g. "U/W", "u/w/g") or a contiguous sequence
// of 1-5 letters from WUBRG in any case (e.g. "UW", "UWg", "uwg", "UBG", "WURBG").
const COLOUR_CODE_PATTERN =
  /(?<![A-Za-z0-9./])([WUBRG](?:\/[WUBRG]){1,4}|[WUBRG]{1,5})(?![A-Za-z0-9./])/gi;

export type ColourMention = {
  matched: string;
  colours: ManaColor[];
};

function hasUniqueLetters(letters: string[]): boolean {
  return new Set(letters).size === letters.length;
}

export function extractDeckNameColourMentions(deckName: string): ColourMention[] {
  const mentions: ColourMention[] = [];
  const seen = new Set<string>();

  const add = (matched: string, colours: readonly ManaColor[]) => {
    const ordered = maskToColours(coloursToMask(colours));
    const key = `${matched.toLowerCase()}:${ordered.join("")}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    mentions.push({ matched, colours: ordered });
  };

  for (const match of deckName.matchAll(NAMED_PATTERN)) {
    const word = match[1];
    const colours = NAMED_COLOUR_COMBINATIONS[word.toLowerCase()];
    if (colours) {
      add(word, colours);
    }
  }

  for (const match of deckName.matchAll(COLOUR_CODE_PATTERN)) {
    const token = match[1];
    const letters = token.replace(/\//g, "").toUpperCase().split("") as ManaColor[];
    if (hasUniqueLetters(letters)) {
      add(token, letters);
    }
  }

  return mentions;
}

export function checkDeckNameColours(
  deckName: string | null | undefined,
  deckColours: readonly ManaColor[] | null
): DecklistWarning[] {
  if (!deckName || deckName.trim() === "" || deckColours === null) {
    return [];
  }
  const actualMask = coloursToMask(deckColours);
  const actualLabel = formatColourCode(deckColours);
  const warnings: DecklistWarning[] = [];

  for (const mention of extractDeckNameColourMentions(deckName)) {
    const expectedMask = coloursToMask(mention.colours);
    if (expectedMask !== actualMask) {
      const expectedLabel = formatColourCode(mention.colours);
      const labelNote =
        mention.matched.toUpperCase() === expectedLabel
          ? `"${mention.matched}"`
          : `"${mention.matched}" (${expectedLabel})`;
      warnings.push({
        code: "deck-colours",
        message: `Deck name mentions ${labelNote}, but the deck's colours are ${actualLabel}.`,
      });
    }
  }

  return warnings;
}
