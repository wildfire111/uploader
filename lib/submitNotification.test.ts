import { describe, expect, it, vi } from "vitest";
import {
  buildSubmitNotificationEmail,
  notifyEventSubmitted,
  SUBMIT_NOTIFICATION_EMAIL,
} from "./submitNotification";
import type { Entry, Event } from "./types";

const event: Event = {
  id: "evt-1",
  name: "GGGongIQ26",
  fullName: "Adventurers Guild IQ",
  date: "2026-09-14",
  attendance: 32,
  status: "submitted",
  createdBy: "to@example.com",
  createdAt: "2026-09-14T10:00:00.000Z",
  moxfieldFolderId: null,
  metadataUnlocked: false,
};

const entries: Entry[] = [
  {
    id: "entry-1",
    eventId: "evt-1",
    placingFrom: 1,
    placingTo: null,
    placingAssigned: true,
    playerName: "Alice",
    deckName: "UW Control",
    decklistRaw: "1 Island",
    moxfieldDeckId: null,
    moxfieldPendingDeckId: null,
    publishClaimedAt: null,
    createdAt: "2026-09-14T10:00:00.000Z",
  },
  {
    id: "entry-2",
    eventId: "evt-1",
    placingFrom: 2,
    placingTo: null,
    placingAssigned: true,
    playerName: "Bob",
    deckName: "Jund",
    decklistRaw: "1 Forest",
    moxfieldDeckId: null,
    moxfieldPendingDeckId: null,
    publishClaimedAt: null,
    createdAt: "2026-09-14T10:01:00.000Z",
  },
];

describe("buildSubmitNotificationEmail", () => {
  it("addresses highlanderdecklists@gmail.com with event details, link, and decklists", () => {
    const email = buildSubmitNotificationEmail({
      event,
      entries,
      submittedBy: "to@example.com",
      eventUrl: "https://example.com/events/evt-1",
    });

    expect(email.to).toBe("highlanderdecklists@gmail.com");
    expect(email.to).toBe(SUBMIT_NOTIFICATION_EMAIL);
    expect(email.subject).toBe("Event submitted for review: Adventurers Guild IQ (14 Sep 2026)");
    expect(email.text).toContain("Event: Adventurers Guild IQ (GGGongIQ26)");
    expect(email.text).toContain("Attendance: 32");
    expect(email.text).toContain("Decks: 2");
    expect(email.text).toContain("Submitted by: to@example.com");
    expect(email.text).toContain("Review event: https://example.com/events/evt-1");
    expect(email.text).toContain("01st Alice — UW Control");
    expect(email.text).toContain("02nd Bob — Jund");
  });
});

describe("notifyEventSubmitted", () => {
  it("sends the formatted email via the provided sender", async () => {
    const send = vi.fn(async () => {});
    await notifyEventSubmitted({ event, entries, submittedBy: "to@example.com" }, send);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "highlanderdecklists@gmail.com",
        subject: expect.stringContaining("Adventurers Guild IQ"),
      })
    );
  });
});
