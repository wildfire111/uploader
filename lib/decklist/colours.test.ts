import { describe, expect, it } from "vitest";
import {
  buildCardColourIndex,
  checkDeckNameColours,
  detectDeckColours,
  extractCardColourMask,
  extractDeckNameColourMentions,
  maskToColours,
  unpackCostMask,
  unpackProdMask,
} from "./colours";

describe("extractCardColourMask", () => {
  it("gives Birds of Paradise cost G and produced none", () => {
    const mask = extractCardColourMask({
      name: "Birds of Paradise",
      mana_cost: "{G}",
      type_line: "Creature — Bird",
      oracle_text: "Flying\n{T}: Add one mana of any color.",
    });
    expect(maskToColours(unpackCostMask(mask))).toEqual(["G"]);
    expect(maskToColours(unpackProdMask(mask))).toEqual([]);
  });

  it("gives Noble Hierarch cost G and produced WUG", () => {
    const mask = extractCardColourMask({
      name: "Noble Hierarch",
      mana_cost: "{G}",
      type_line: "Creature — Human Druid",
      oracle_text: "Exalted (Whenever a creature you control attacks alone, that creature gets +1/+1 until end of turn.)\n{T}: Add {G}, {W}, or {U}.",
    });
    expect(maskToColours(unpackCostMask(mask))).toEqual(["G"]);
    expect(maskToColours(unpackProdMask(mask))).toEqual(["W", "U", "G"]);
  });

  it("gives Atraxa cost WUBG and produced none", () => {
    const mask = extractCardColourMask({
      name: "Atraxa, Grand Unifier",
      mana_cost: "{3}{G}{W}{U}{B}",
      type_line: "Legendary Creature — Phyrexian Angel",
      oracle_text: "Flying, vigilance, deathtouch, lifelink",
    });
    expect(maskToColours(unpackCostMask(mask))).toEqual(["W", "U", "B", "G"]);
    expect(maskToColours(unpackProdMask(mask))).toEqual([]);
  });

  it("reads basic land types on duals and triomes", () => {
    const tundra = extractCardColourMask({
      name: "Tundra",
      mana_cost: "",
      type_line: "Land — Plains Island",
      oracle_text: "({T}: Add {W} or {U}.)",
    });
    expect(maskToColours(unpackCostMask(tundra))).toEqual([]);
    expect(maskToColours(unpackProdMask(tundra))).toEqual(["W", "U"]);

    const triome = extractCardColourMask({
      name: "Savai Triome",
      mana_cost: "",
      type_line: "Land — Mountain Plains Swamp",
      oracle_text: "({T}: Add {R}, {W}, or {B}.)\nSavai Triome enters the battlefield tapped.",
    });
    expect(maskToColours(unpackProdMask(triome))).toEqual(["W", "B", "R"]);
  });

  it("handles hybrid, Phyrexian, and double-faced cards", () => {
    const dfc = extractCardColourMask({
      name: "Valki, God of Lies // Tibalt, Cosmic Impostor",
      card_faces: [
        { mana_cost: "{1}{B}", type_line: "Legendary Creature", oracle_text: "" },
        { mana_cost: "{5}{B}{R}", type_line: "Legendary Planeswalker", oracle_text: "" },
      ],
    });
    expect(maskToColours(unpackCostMask(dfc))).toEqual(["B", "R"]);
    expect(maskToColours(unpackProdMask(dfc))).toEqual([]);
  });

  it("does not count fetchlands or any-colour lands as producing specific pips", () => {
    const fetch = extractCardColourMask({
      name: "Polluted Delta",
      type_line: "Land",
      oracle_text: "{T}, Pay 1 life, Sacrifice Polluted Delta: Search your library for an Island or Swamp card.",
    });
    expect(maskToColours(unpackProdMask(fetch))).toEqual([]);

    const confluence = extractCardColourMask({
      name: "Mana Confluence",
      type_line: "Land",
      oracle_text: "{T}, Pay 1 life: Add one mana of any color.",
    });
    expect(maskToColours(unpackProdMask(confluence))).toEqual([]);
  });
});

describe("detectDeckColours", () => {
  const index = buildCardColourIndex({
    "Noble Hierarch": extractCardColourMask({
      mana_cost: "{G}",
      oracle_text: "{T}: Add {G}, {W}, or {U}.",
    }),
    "Birds of Paradise": extractCardColourMask({
      mana_cost: "{G}",
      oracle_text: "{T}: Add one mana of any color.",
    }),
    "Atraxa, Grand Unifier": extractCardColourMask({
      mana_cost: "{3}{G}{W}{U}{B}",
      oracle_text: "Flying",
    }),
    "Island": extractCardColourMask({ type_line: "Basic Land — Island" }),
    "Forest": extractCardColourMask({ type_line: "Basic Land — Forest" }),
    "Swamp": extractCardColourMask({ type_line: "Basic Land — Swamp" }),
    "Brainstorm": extractCardColourMask({ mana_cost: "{U}" }),
    "Reanimate": extractCardColourMask({ mana_cost: "{B}" }),
    "Sol Ring": extractCardColourMask({ mana_cost: "{1}", oracle_text: "{T}: Add {C}{C}." }),
  });

  it("stops Noble Hierarch from making a UG deck appear Bant when no white spells are played", () => {
    const colours = detectDeckColours(
      [{ name: "Noble Hierarch" }, { name: "Brainstorm" }, { name: "Forest" }, { name: "Island" }],
      index
    );
    expect(colours).toEqual(["U", "G"]);
  });

  it("stops an uncastable Atraxa in a UB reanimator deck from appearing WUBG", () => {
    const colours = detectDeckColours(
      [{ name: "Atraxa, Grand Unifier" }, { name: "Reanimate" }, { name: "Brainstorm" }, { name: "Island" }, { name: "Swamp" }],
      index
    );
    expect(colours).toEqual(["U", "B"]);
  });

  it("excludes all colours of a card if any of its colours can't be produced", () => {
    // Forest + Noble Hierarch produces WUG, but Atraxa needs B too, so Atraxa adds none of its colours
    const colours = detectDeckColours(
      [{ name: "Forest" }, { name: "Noble Hierarch" }, { name: "Atraxa, Grand Unifier" }],
      index
    );
    expect(colours).toEqual(["G"]);
  });

  it("does not count Birds of Paradise as producing any colour", () => {
    const colours = detectDeckColours([{ name: "Birds of Paradise" }], index);
    expect(colours).toEqual([]);
  });

  it("returns empty array for a colourless deck", () => {
    const colours = detectDeckColours([{ name: "Sol Ring" }], index);
    expect(colours).toEqual([]);
  });
});

describe("extractDeckNameColourMentions & checkDeckNameColours", () => {
  it("recognises WUBRG codes in any order, mixed case, lowercase, and slash forms", () => {
    expect(extractDeckNameColourMentions("UW Control")).toEqual([
      { matched: "UW", colours: ["W", "U"] },
    ]);
    expect(extractDeckNameColourMentions("UWg Blink")).toEqual([
      { matched: "UWg", colours: ["W", "U", "G"] },
    ]);
    expect(extractDeckNameColourMentions("uwg blink")).toEqual([
      { matched: "uwg", colours: ["W", "U", "G"] },
    ]);
    expect(extractDeckNameColourMentions("WURBG Niv")).toEqual([
      { matched: "WURBG", colours: ["W", "U", "B", "R", "G"] },
    ]);
    expect(extractDeckNameColourMentions("U/B Tempo")).toEqual([
      { matched: "U/B", colours: ["U", "B"] },
    ]);
    expect(extractDeckNameColourMentions("Mono R")).toEqual([
      { matched: "R", colours: ["R"] },
    ]);
  });

  it("ignores repeated-letter tokens and words with non-colour letters", () => {
    expect(extractDeckNameColourMentions("WW Aggro")).toEqual([]);
    expect(extractDeckNameColourMentions("GRN Midrange")).toEqual([]);
  });

  it("recognises guild and triome/shard/wedge names including Azorious", () => {
    expect(extractDeckNameColourMentions("Azorious Control")).toEqual([
      { matched: "Azorious", colours: ["W", "U"] },
    ]);
    expect(extractDeckNameColourMentions("Jund Midrange")).toEqual([
      { matched: "Jund", colours: ["B", "R", "G"] },
    ]);
    expect(extractDeckNameColourMentions("Bant Blink")).toEqual([
      { matched: "Bant", colours: ["W", "U", "G"] },
    ]);
  });

  it("returns no warning when deck name matches detected colours", () => {
    expect(checkDeckNameColours("Azorious Control", ["W", "U"])).toEqual([]);
    expect(checkDeckNameColours("Jund Midrange", ["B", "R", "G"])).toEqual([]);
    expect(checkDeckNameColours("RUG Delver", ["U", "R", "G"])).toEqual([]);
    expect(checkDeckNameColours("WURBG Soup", ["W", "U", "B", "R", "G"])).toEqual([]);
  });

  it("returns an explanatory warning when deck name colours do not match", () => {
    const warnings = checkDeckNameColours("Azorious Control", ["W", "U", "G"]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].code).toBe("deck-colours");
    expect(warnings[0].message).toContain("Azorious");
    expect(warnings[0].message).toContain("WU");
    expect(warnings[0].message).toContain("WUG");

    const jundWarnings = checkDeckNameColours("Jund", ["B", "G"]);
    expect(jundWarnings).toHaveLength(1);
    expect(jundWarnings[0].message).toContain("Jund");
    expect(jundWarnings[0].message).toContain("BRG");
    expect(jundWarnings[0].message).toContain("BG");

    const codeWarnings = checkDeckNameColours("UBG Midrange", ["U", "B"]);
    expect(codeWarnings).toHaveLength(1);
    expect(codeWarnings[0].message).toContain("UBG");
    expect(codeWarnings[0].message).toContain("UB");
  });
});
