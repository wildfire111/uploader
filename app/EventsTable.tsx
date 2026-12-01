"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DEFAULT_ADMIN_SORT,
  distinctEventYears,
  distinctSubmitters,
  EMPTY_EVENTS_FILTER,
  filterEvents,
  sortEvents,
  toggleSort,
  type EventsFilter,
  type EventsSort,
  type SortColumn,
  type StatusFilter,
} from "@/lib/eventsTable";
import { formatDisplayDate } from "@/lib/formatDate";
import { getStatusLabelWithProgress } from "@/lib/statusLabel";
import type { EventListItem } from "@/lib/types";

function SortHeader({
  label,
  column,
  sort,
  onSort,
  className,
}: {
  label: string;
  column: Exclude<SortColumn, "default">;
  sort: EventsSort;
  onSort: (column: Exclude<SortColumn, "default">) => void;
  className?: string;
}) {
  const active = sort.column === column;
  const ariaSort = active ? (sort.direction === "asc" ? "ascending" : "descending") : "none";
  return (
    <th className={className} aria-sort={ariaSort}>
      <button
        type="button"
        className="sort-header-button"
        onClick={() => onSort(column)}
      >
        <span>{label}</span>
        <span className="sort-indicator" aria-hidden="true">
          {active ? (sort.direction === "asc" ? "▲" : "▼") : "⇅"}
        </span>
      </button>
    </th>
  );
}

export function EventsTable({
  events,
  currentUserEmail,
}: {
  events: EventListItem[];
  currentUserEmail: string;
}) {
  const [filter, setFilter] = useState<EventsFilter>(EMPTY_EVENTS_FILTER);
  const [sort, setSort] = useState<EventsSort>(DEFAULT_ADMIN_SORT);

  const years = useMemo(() => distinctEventYears(events), [events]);
  const submitters = useMemo(() => distinctSubmitters(events), [events]);

  const visibleEvents = useMemo(
    () => sortEvents(filterEvents(events, filter), sort),
    [events, filter, sort]
  );

  const isFiltered =
    filter.name.trim() !== "" ||
    filter.year !== "all" ||
    filter.status !== "all" ||
    filter.createdBy !== "all";
  const isCustomSort = sort.column !== "default";

  function handleSort(column: Exclude<SortColumn, "default">) {
    setSort((current) => toggleSort(current, column));
  }

  function resetControls() {
    setFilter(EMPTY_EVENTS_FILTER);
    setSort(DEFAULT_ADMIN_SORT);
  }

  return (
    <>
      <div className="events-filter-bar" role="search" aria-label="Filter events">
        <label>
          Name
          <input
            type="search"
            placeholder="Filter by code or name…"
            value={filter.name}
            onChange={(e) => setFilter((f) => ({ ...f, name: e.target.value }))}
          />
        </label>
        <label>
          Year
          <select
            value={filter.year}
            onChange={(e) => setFilter((f) => ({ ...f, year: e.target.value }))}
          >
            <option value="all">All years</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={filter.status}
            onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value as StatusFilter }))}
          >
            <option value="all">All statuses</option>
            <option value="unpublished">Unpublished</option>
            <option value="submitted">Submitted</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </label>
        <label>
          Submitted by
          <select
            value={filter.createdBy}
            onChange={(e) => setFilter((f) => ({ ...f, createdBy: e.target.value }))}
          >
            <option value="all">All submitters</option>
            {submitters.map((email) => (
              <option key={email} value={email}>
                {email === currentUserEmail ? "(you)" : email}
              </option>
            ))}
          </select>
        </label>
        {isFiltered || isCustomSort ? (
          <button type="button" className="events-filter-reset" onClick={resetControls}>
            Reset
          </button>
        ) : null}
      </div>

      {isFiltered ? (
        <p className="mt-0 mb-2 text-sm text-muted">
          Showing {visibleEvents.length} of {events.length} {events.length === 1 ? "event" : "events"}
        </p>
      ) : null}

      <table>
        <thead>
          <tr>
            <SortHeader
              label="Name"
              column="name"
              sort={sort}
              onSort={handleSort}
              className="cell-name"
            />
            <SortHeader label="Date" column="date" sort={sort} onSort={handleSort} />
            <SortHeader label="Decks" column="decks" sort={sort} onSort={handleSort} />
            <SortHeader label="Status" column="status" sort={sort} onSort={handleSort} />
            <SortHeader label="Submitted by" column="createdBy" sort={sort} onSort={handleSort} />
          </tr>
        </thead>
        <tbody>
          {visibleEvents.map((event) => (
            <tr key={event.id}>
              <td className="cell-name" title={`${event.name} — ${event.fullName}`}>
                <Link href={`/events/${event.id}`}>{event.name}</Link>
              </td>
              <td>{formatDisplayDate(event.date)}</td>
              <td className="tabular-nums">{event.entryCount}</td>
              <td>
                {getStatusLabelWithProgress(event.status, event.publishedCount, event.entryCount)}
              </td>
              <td>{event.createdBy === currentUserEmail ? "(you)" : event.createdBy}</td>
            </tr>
          ))}
          {visibleEvents.length === 0 ? (
            <tr>
              <td colSpan={5}>
                {events.length === 0 ? "No events yet." : "No events match the current filters."}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </>
  );
}
