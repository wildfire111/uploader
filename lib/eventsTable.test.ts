import { describe, expect, it } from "vitest";
import {
  DEFAULT_ADMIN_SORT,
  distinctEventYears,
  distinctSubmitters,
  EMPTY_EVENTS_FILTER,
  filterEvents,
  sortEvents,
  toggleSort,
} from "./eventsTable";
import type { EventListItem } from "./types";

function makeEvent(overrides: Partial<EventListItem>): EventListItem {
  return {
    id: "1",
    name: "AlphaIQ",
    fullName: "Alpha Invitational Qualifier",
    date: "2026-06-15",
    attendance: 32,
    status: "published",
    createdBy: "alice@example.com",
    createdAt: "2026-06-15T10:00:00.000Z",
    moxfieldFolderId: null,
    metadataUnlocked: false,
    entryCount: 8,
    publishedCount: 8,
    ...overrides,
  };
}

const sample: EventListItem[] = [
  makeEvent({
    id: "pub-new",
    name: "ZetaOpen",
    fullName: "Zeta Open",
    date: "2026-10-01",
    status: "published",
    createdBy: "bob@example.com",
    entryCount: 16,
  }),
  makeEvent({
    id: "sub-old",
    name: "BetaIQ",
    fullName: "Beta Invitational",
    date: "2025-11-20",
    status: "submitted",
    createdBy: "alice@example.com",
    entryCount: 8,
    publishedCount: 0,
  }),
  makeEvent({
    id: "draft-mid",
    name: "GammaDraft",
    fullName: "Gamma Draft Event",
    date: "2026-03-01",
    status: "draft",
    createdBy: "admin@example.com",
    entryCount: 4,
    publishedCount: 0,
  }),
  makeEvent({
    id: "sub-new",
    name: "DeltaIQ",
    fullName: "Delta Invitational",
    date: "2026-09-01",
    status: "submitted",
    createdBy: "charlie@example.com",
    entryCount: 12,
    publishedCount: 2,
  }),
];

describe("sortEvents", () => {
  it("puts unpublished events at the top by default (submitted before draft, then published by date desc)", () => {
    const ids = sortEvents(sample, DEFAULT_ADMIN_SORT).map((e) => e.id);
    expect(ids).toEqual(["sub-new", "sub-old", "draft-mid", "pub-new"]);
  });

  it("sorts by name ascending and descending", () => {
    expect(sortEvents(sample, { column: "name", direction: "asc" }).map((e) => e.name)).toEqual([
      "BetaIQ",
      "DeltaIQ",
      "GammaDraft",
      "ZetaOpen",
    ]);
    expect(sortEvents(sample, { column: "name", direction: "desc" }).map((e) => e.name)).toEqual([
      "ZetaOpen",
      "GammaDraft",
      "DeltaIQ",
      "BetaIQ",
    ]);
  });

  it("sorts by date ascending and descending", () => {
    expect(sortEvents(sample, { column: "date", direction: "desc" }).map((e) => e.id)).toEqual([
      "pub-new",
      "sub-new",
      "draft-mid",
      "sub-old",
    ]);
    expect(sortEvents(sample, { column: "date", direction: "asc" }).map((e) => e.id)).toEqual([
      "sub-old",
      "draft-mid",
      "sub-new",
      "pub-new",
    ]);
  });

  it("sorts by deck count", () => {
    expect(sortEvents(sample, { column: "decks", direction: "desc" }).map((e) => e.entryCount)).toEqual([
      16, 12, 8, 4,
    ]);
    expect(sortEvents(sample, { column: "decks", direction: "asc" }).map((e) => e.entryCount)).toEqual([
      4, 8, 12, 16,
    ]);
  });

  it("sorts by submitter", () => {
    expect(sortEvents(sample, { column: "createdBy", direction: "asc" }).map((e) => e.createdBy)).toEqual([
      "admin@example.com",
      "alice@example.com",
      "bob@example.com",
      "charlie@example.com",
    ]);
  });
});

describe("toggleSort", () => {
  it("defaults date and decks to desc, text columns to asc, and flips direction on repeat click", () => {
    expect(toggleSort(DEFAULT_ADMIN_SORT, "date")).toEqual({ column: "date", direction: "desc" });
    expect(toggleSort({ column: "date", direction: "desc" }, "date")).toEqual({
      column: "date",
      direction: "asc",
    });
    expect(toggleSort(DEFAULT_ADMIN_SORT, "name")).toEqual({ column: "name", direction: "asc" });
  });
});

describe("filterEvents", () => {
  it("returns all events with empty filter", () => {
    expect(filterEvents(sample, EMPTY_EVENTS_FILTER)).toHaveLength(4);
  });

  it("filters by name or fullName substring", () => {
    expect(filterEvents(sample, { ...EMPTY_EVENTS_FILTER, name: "invitational" }).map((e) => e.id)).toEqual([
      "sub-old",
      "sub-new",
    ]);
    expect(filterEvents(sample, { ...EMPTY_EVENTS_FILTER, name: "zeta" }).map((e) => e.id)).toEqual([
      "pub-new",
    ]);
  });

  it("filters by year, status, and submitter", () => {
    expect(filterEvents(sample, { ...EMPTY_EVENTS_FILTER, year: "2025" }).map((e) => e.id)).toEqual([
      "sub-old",
    ]);
    expect(filterEvents(sample, { ...EMPTY_EVENTS_FILTER, status: "unpublished" }).map((e) => e.id)).toEqual([
      "sub-old",
      "draft-mid",
      "sub-new",
    ]);
    expect(filterEvents(sample, { ...EMPTY_EVENTS_FILTER, status: "published" }).map((e) => e.id)).toEqual([
      "pub-new",
    ]);
    expect(
      filterEvents(sample, { ...EMPTY_EVENTS_FILTER, createdBy: "alice@example.com" }).map((e) => e.id)
    ).toEqual(["sub-old"]);
  });
});

describe("distinct helpers", () => {
  it("returns distinct years descending and submitters ascending", () => {
    expect(distinctEventYears(sample)).toEqual(["2026", "2025"]);
    expect(distinctSubmitters(sample)).toEqual([
      "admin@example.com",
      "alice@example.com",
      "bob@example.com",
      "charlie@example.com",
    ]);
  });
});
