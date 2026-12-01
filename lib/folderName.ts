type DeckFolderNameInput = {
  date: string; // YYYY-MM-DD
  fullName: string;
};

export function formatDeckFolderName(input: DeckFolderNameInput): string {
  return `${input.date.replace(/-/g, "")} - ${input.fullName.trim()}`;
}

export function formatYearFolderName(date: string): string {
  return date.trim().slice(0, 4);
}
