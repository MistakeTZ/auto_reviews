export const DURATIONS = [7, 14, 21, 28, 35, 42, 49, 56];
export const ROTATIONS = [30, 60, 120];
export const MIN_DAYS = 1;
export const MAX_DAYS = 56;

export type Draft = {
  name: string;
  startMode: "now" | "later";
  /** Value of <input type="datetime-local">, local time. */
  startAt: string;
  duration: number;
  customDuration: boolean;
  rotation: number;
  /** Per photo; empty = no limit. */
  maxViews: string;
  applyWinner: boolean;
  note: string;
};

export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function emptyDraft(): Draft {
  const start = new Date(Date.now() + 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  return {
    name: "",
    startMode: "now",
    startAt: toLocalInput(start),
    duration: 7,
    customDuration: false,
    rotation: 30,
    maxViews: "",
    applyWinner: true,
    note: "",
  };
}

/** ISO start time for the API ("" = right away), or null if the date is not valid. */
export function startIso(draft: Draft): string | null {
  if (draft.startMode === "now") return "";
  const date = new Date(draft.startAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function durationValid(days: number): boolean {
  return Number.isInteger(days) && days >= MIN_DAYS && days <= MAX_DAYS;
}
