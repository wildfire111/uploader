"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { analyseDecklist, cardNameCheck } from "@/lib/decklist/analyse";
import type { ManaColor } from "@/lib/decklist/colours";
import { setCompanion } from "@/lib/decklist/companion";
import { normaliseCardName } from "@/lib/decklist/normalise";
import { checkDecklist } from "@/lib/decklist/rules";
import type { CheckLists } from "@/lib/decklist/types";

const COLOR_NAMES: Record<ManaColor, string> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};

// how long the last line has to sit untouched before it counts as finished
const LAST_LINE_IDLE_MS = 1500;

// deferred so typing or pasting a long list is never held up by the check
export function DecklistChecks({
  deckName,
  decklistRaw,
  lists,
  typing = false,
  onChange,
}: {
  deckName?: string;
  decklistRaw: string;
  lists: CheckLists;
  // present when the decklist can be edited, which is what lets the companion be picked here
  onChange?: (decklistRaw: string) => void;
  // the decklist box has focus, so the last line may be half typed
  typing?: boolean;
}) {
  const deferred = useDeferredValue(decklistRaw);
  const deferredDeckName = useDeferredValue(deckName);

  // a half-typed name ("Lightning Bo") shouldn't flag, so while the user is typing the last line
  // only counts once they start a new line, pause, or leave the box
  const [idleText, setIdleText] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setIdleText(deferred), LAST_LINE_IDLE_MS);
    return () => clearTimeout(timer);
  }, [deferred]);
  const lastLineFinished = !typing || /\n\s*$/.test(deferred) || idleText === deferred;

  const result = useMemo(() => {
    if (deferred.trim() === "") {
      return null;
    }
    const analysis = analyseDecklist(deferred, lists, deferredDeckName);
    let unknownCards = analysis.unknownCards;
    if (!lastLineFinished && unknownCards.length > 0) {
      const finishedLines = deferred.slice(0, deferred.lastIndexOf("\n") + 1);
      unknownCards = analyseDecklist(finishedLines, lists, deferredDeckName).unknownCards;
    }
    return { analysis, warnings: checkDecklist({ ...analysis, unknownCards }), unknownCards };
  }, [deferred, deferredDeckName, lists, lastLineFinished]);

  if (!result) {
    return null;
  }
  const { analysis, warnings } = result;
  const pickCompanion = (name: string | null) => onChange?.(setCompanion(decklistRaw, name, cardNameCheck(lists)));
  // the sideboard cards that can be the companion, plus the one chosen even if it can't
  const companionChoices = onChange
    ? analysis.cards.filter(
        (card) =>
          card.board === "side" &&
          (card.companion || lists.companions?.has(normaliseCardName(card.name)))
      )
    : [];
  return (
    <div>
      <p className="mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
        <span>
          Maindeck {analysis.mainCount} &middot; Sideboard {analysis.sideCount}
          {analysis.total !== null ? (
            <>
              {" "}
              &middot; Points {analysis.total}
            </>
          ) : null}
        </span>
        {analysis.colours !== null ? (
          <span className="deck-colours" aria-label={`Included colours: ${analysis.colours.length === 0 ? "Colourless" : analysis.colours.map((c) => COLOR_NAMES[c]).join(", ")}`}>
            &middot; Colours:{" "}
            {analysis.colours.length === 0 ? (
              <span className="mana-pip mana-pip-C" title="Colourless">
                C
              </span>
            ) : (
              analysis.colours.map((color) => (
                <span
                  key={color}
                  className={`mana-pip mana-pip-${color}`}
                  title={COLOR_NAMES[color]}
                >
                  {color}
                </span>
              ))
            )}
          </span>
        ) : null}
      </p>
      {companionChoices.map((card) => (
        <label key={card.name} className="companion-pill">
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={card.companion === true}
            onClick={() => pickCompanion(card.companion ? null : card.name)}
          />
          Companion: {card.name}
        </label>
      ))}
      {warnings.map((warning) => (
        <p key={warning.message} className="warning">
          {warning.message}
        </p>
      ))}
    </div>
  );
}
