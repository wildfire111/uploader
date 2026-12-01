import { formatDisplayDate } from "./formatDate";
import { formatPlacing } from "./placing";
import type { Entry, Event } from "./types";

export const SUBMIT_NOTIFICATION_EMAIL = "highlanderdecklists@gmail.com";

type SendEmailFn = (input: { to: string; subject: string; text: string }) => Promise<void>;

export function buildSubmitNotificationEmail(input: {
  event: Event;
  entries: Entry[];
  submittedBy: string;
  eventUrl?: string | null;
}): { to: string; subject: string; text: string } {
  const { event, entries, submittedBy, eventUrl } = input;
  const date = formatDisplayDate(event.date);
  const deckLines = entries.map(
    (entry) => `- ${formatPlacing(entry, event.attendance)} ${entry.playerName} — ${entry.deckName}`
  );

  const lines = [
    `An event has been submitted for review.`,
    "",
    `Event: ${event.fullName} (${event.name})`,
    `Date: ${date}`,
    `Attendance: ${event.attendance}`,
    `Decks: ${entries.length}`,
    `Submitted by: ${submittedBy}`,
  ];

  if (eventUrl) {
    lines.push("", `Review event: ${eventUrl}`);
  }

  if (deckLines.length > 0) {
    lines.push("", "Decklists:", ...deckLines);
  }

  return {
    to: SUBMIT_NOTIFICATION_EMAIL,
    subject: `Event submitted for review: ${event.fullName} (${date})`,
    text: lines.join("\n"),
  };
}

export async function notifyEventSubmitted(
  input: {
    event: Event;
    entries: Entry[];
    submittedBy: string;
    eventUrl?: string | null;
  },
  send: SendEmailFn
): Promise<void> {
  await send(buildSubmitNotificationEmail(input));
}
