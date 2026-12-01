import { PLAY } from "./config";

/*
 * Contest months are calendar months in America/New_York (DECISIONS.md
 * 2026-12-01). A month is written "YYYY-MM".
 */

const parts = (at: Date) => {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: PLAY.contest.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => Number(f.find((p) => p.type === t)!.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
};

export function monthOf(at: Date) {
  const p = parts(at);
  return `${p.year}-${String(p.month).padStart(2, "0")}`;
}

/** Midnight New York time on the first of the month, as an instant. */
export function monthStart(month: string) {
  const [y, m] = month.split("-").map(Number);
  for (const offset of [5, 4]) {
    const at = new Date(Date.UTC(y, m - 1, 1, offset));
    const p = parts(at);
    if (p.day === 1 && p.hour === 0 && p.minute === 0) return at;
  }
  throw new Error("Unknown month start.");
}

export function nextMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

export function previousMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export const monthEnd = (month: string) => monthStart(nextMonth(month));

export function monthName(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}
