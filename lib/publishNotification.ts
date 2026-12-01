import { formatDisplayDate } from "./formatDate";
import { formatPlacing } from "./placing";
import type { Entry, Event } from "./types";

export const PUBLISH_NOTIFICATION_EMAIL = "highlanderdecklists@gmail.com";

type SendEmailFn = (input: { to: string; subject: string; text: string }) => Promise<void>;

export function buildPublishNotificationEmail(input: {
  event: Event;
  entries: Entry[];
  publishedBy: string;
}): { to: string; subject: string; text: string } {
  const { event, entries, publishedBy } = input;
  const date = formatDisplayDate(event.date);
  const deckLines = entries.map(
    (entry) => `- ${formatPlacing(entry, event.attendance)} ${entry.playerName} — ${entry.deckName}`
  );

  const lines = [
    `A new event has been published to Moxfield.`,
    "",
    `Event: ${event.fullName} (${event.name})`,
    `Date: ${date}`,
    `Attendance: ${event.attendance}`,
    `Decks: ${entries.length}`,
    `Submitted by: ${event.createdBy}`,
    `Published by: ${publishedBy}`,
  ];

  if (deckLines.length > 0) {
    lines.push("", "Decklists:", ...deckLines);
  }

  return {
    to: PUBLISH_NOTIFICATION_EMAIL,
    subject: `Event published: ${event.fullName} (${date})`,
    text: lines.join("\n"),
  };
}

export async function notifyEventPublished(
  input: {
    event: Event;
    entries: Entry[];
    publishedBy: string;
  },
  send: SendEmailFn
): Promise<void> {
  await send(buildPublishNotificationEmail(input));
}
