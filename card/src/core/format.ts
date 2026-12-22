/** Plain-language numbers and times for the card. Pure, so they are tested without a browser. */
const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const midnight = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0);

/** Whole minutes as "45 min", "1 h 5 min", "2 h". */
export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}

/** The machine's own display: "0:42". */
export const display = (minutes: number): string => `${Math.floor(minutes / 60)}:${String(Math.round(minutes) % 60).padStart(2, "0")}`;

export const clock = (ms: number, locale?: string): string => new Date(ms).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

/** "just now", "12 min ago", "3 h ago", "yesterday", then a date. */
export function ago(then: number, now: number, locale?: string): string {
  const age = now - then;
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < DAY && midnight(then) === midnight(now)) return `${Math.floor(age / HOUR)} h ago`;
  const days = Math.round((midnight(now) - midnight(then)) / DAY);
  if (days <= 1) return "yesterday";
  return new Date(then).toLocaleDateString(locale, days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
}

export function parseTime(value: unknown): number | undefined {
  const ms = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : undefined;
}

export function parseNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
