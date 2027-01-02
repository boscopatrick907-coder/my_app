/** Calendar helpers. Days are plain "YYYY-MM-DD" strings in the user's time zone. */

export const DEFAULT_TZ = "Africa/Douala";
export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function isValidTz(tz: string | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's date and minutes-since-midnight in a time zone. */
export function nowIn(tz: string): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function isDay(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

export function addDays(day: string, n: number): string {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(day: string): number {
  return (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 864e5);
}

export function formatDay(day: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export function formatTime(min: number) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function parseTime(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

export const ALL_WEEKDAYS = 0b0011111;
export const WEEKEND = 0b1100000;
export const EVERY_DAY = 0b1111111;

export function runsOn(days: number, day: string) {
  return (days & (1 << weekdayIndex(day))) !== 0;
}

export function describeDays(days: number) {
  if (days === EVERY_DAY) return "Every day";
  if (days === ALL_WEEKDAYS) return "Mon–Fri";
  if (days === WEEKEND) return "Weekends";
  return DAY_NAMES.filter((_, i) => days & (1 << i)).join(", ");
}

/** Monday of the week that contains `day`. */
export function weekStart(day: string) {
  return addDays(day, -weekdayIndex(day));
}

/** "YYYY-MM" of a day. */
export function monthOf(day: string) {
  return day.slice(0, 7);
}

export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function formatMonth(month: string, opts: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) {
  return new Date(month + "-15T12:00:00Z").toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

/** True when `day` falls in the last 7 days of its month (the last Sunday is in there). */
export function inLastWeekOfMonth(day: string) {
  return monthOf(addDays(day, 7)) !== monthOf(day);
}

/** The "YYYY-MM-DD" day an instant falls on in a time zone. */
export function dayIn(tz: string, instant: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(instant));
}
