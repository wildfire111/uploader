import { describe, expect, it, vi } from "vitest";
import {
  buildPublishNotificationEmail,
  notifyEventPublished,
  PUBLISH_NOTIFICATION_EMAIL,
} from "./publishNotification";
import type { Entry, Event } from "./types";

const event: Event = {
  id: "evt-1",
  name: "GGGongIQ26",
  fullName: "Adventurers Guild IQ",
  date: "2026-09-14",
  attendance: 32,
  status: "published",
  createdBy: "to@example.com",
  createdAt: "2026-09-14T10:00:00.000Z",
  moxfieldFolderId: "folder-1",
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
    moxfieldDeckId: "deck-1",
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
    moxfieldDeckId: "deck-2",
    moxfieldPendingDeckId: null,
    publishClaimedAt: null,
    createdAt: "2026-09-14T10:01:00.000Z",
  },
];

describe("buildPublishNotificationEmail", () => {
  it("addresses highlanderdecklists@gmail.com with event details and decklists", () => {
    const email = buildPublishNotificationEmail({
      event,
      entries,
      publishedBy: "admin@example.com",
    });

    expect(email.to).toBe("highlanderdecklists@gmail.com");
    expect(email.to).toBe(PUBLISH_NOTIFICATION_EMAIL);
    expect(email.subject).toBe("Event published: Adventurers Guild IQ (14 Sep 2026)");
    expect(email.text).toContain("Event: Adventurers Guild IQ (GGGongIQ26)");
    expect(email.text).toContain("Attendance: 32");
    expect(email.text).toContain("Decks: 2");
    expect(email.text).toContain("Submitted by: to@example.com");
    expect(email.text).toContain("Published by: admin@example.com");
    expect(email.text).toContain("01st Alice — UW Control");
    expect(email.text).toContain("02nd Bob — Jund");
  });
});

describe("notifyEventPublished", () => {
  it("sends the formatted email via the provided sender", async () => {
    const send = vi.fn(async () => {});
    await notifyEventPublished({ event, entries, publishedBy: "admin@example.com" }, send);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "highlanderdecklists@gmail.com",
        subject: expect.stringContaining("Adventurers Guild IQ"),
      })
    );
  });
});
