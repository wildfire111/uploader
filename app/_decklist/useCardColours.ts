"use client";

import { useEffect, useMemo, useState } from "react";
import { buildCardColourIndex, type CardColourIndex, type CardColourMap } from "@/lib/decklist/colours";

// Downloads the card-colour map after the page is up. The URL carries the list's version, so the
// browser keeps its copy until the list changes. Returns null until the map has arrived.
export function useCardColours(version: number | null): CardColourIndex | null {
  const [rawMap, setRawMap] = useState<CardColourMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(version === null ? "/api/card-colours" : `/api/card-colours?v=${version}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!cancelled && body?.colours && typeof body.colours === "object") {
          setRawMap(body.colours as CardColourMap);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version]);

  return useMemo(() => (rawMap ? buildCardColourIndex(rawMap) : null), [rawMap]);
}
