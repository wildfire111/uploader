import type { EventListItem, EventStatus } from "./types";

export type SortColumn = "default" | "name" | "date" | "decks" | "status" | "createdBy";
export type SortDirection = "asc" | "desc";
export type EventsSort = { column: SortColumn; direction: SortDirection };
export type StatusFilter = "all" | "unpublished" | EventStatus;

export type EventsFilter = {
  name: string;
  year: string;
  status: StatusFilter;
  createdBy: string;
};

export const DEFAULT_ADMIN_SORT: EventsSort = { column: "default", direction: "asc" };

export const EMPTY_EVENTS_FILTER: EventsFilter = {
  name: "",
  year: "all",
  status: "all",
  createdBy: "all",
};

const STATUS_ORDER: Record<EventStatus, number> = {
  submitted: 0,
  draft: 1,
  published: 2,
};

export function isUnpublished(event: Pick<EventListItem, "status">): boolean {
  return event.status !== "published";
}

export function toggleSort(current: EventsSort, column: Exclude<SortColumn, "default">): EventsSort {
  if (current.column === column) {
    return { column, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  const initialDirection: SortDirection = column === "date" || column === "decks" ? "desc" : "asc";
  return { column, direction: initialDirection };
}

export function filterEvents(events: EventListItem[], filter: EventsFilter): EventListItem[] {
  const query = filter.name.trim().toLowerCase();
  return events.filter((event) => {
    if (
      query !== "" &&
      !event.name.toLowerCase().includes(query) &&
      !event.fullName.toLowerCase().includes(query)
    ) {
      return false;
    }
    if (filter.year !== "all" && event.date.slice(0, 4) !== filter.year) {
      return false;
    }
    if (filter.status === "unpublished" && !isUnpublished(event)) {
      return false;
    }
    if (filter.status !== "all" && filter.status !== "unpublished" && event.status !== filter.status) {
      return false;
    }
    if (filter.createdBy !== "all" && event.createdBy !== filter.createdBy) {
      return false;
    }
    return true;
  });
}

function compareByDateDesc(a: EventListItem, b: EventListItem): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

export function sortEvents(events: EventListItem[], sort: EventsSort): EventListItem[] {
  const copy = [...events];
  copy.sort((a, b) => {
    if (sort.column === "default") {
      const pubDiff = Number(!isUnpublished(a)) - Number(!isUnpublished(b));
      if (pubDiff !== 0) {
        return pubDiff;
      }
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) {
        return statusDiff;
      }
      return compareByDateDesc(a, b);
    }

    let cmp = 0;
    switch (sort.column) {
      case "name":
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
        break;
      case "date":
        cmp = a.date.localeCompare(b.date);
        break;
      case "decks":
        cmp = a.entryCount - b.entryCount;
        break;
      case "status":
        cmp = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        break;
      case "createdBy":
        cmp = a.createdBy.localeCompare(b.createdBy, undefined, { sensitivity: "base" });
        break;
    }

    if (cmp !== 0) {
      return sort.direction === "asc" ? cmp : -cmp;
    }
    return compareByDateDesc(a, b);
  });
  return copy;
}

export function distinctEventYears(events: EventListItem[]): string[] {
  return [...new Set(events.map((e) => e.date.slice(0, 4)).filter(Boolean))].sort((a, b) =>
    b.localeCompare(a)
  );
}

export function distinctSubmitters(events: EventListItem[]): string[] {
  return [...new Set(events.map((e) => e.createdBy))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  );
}
