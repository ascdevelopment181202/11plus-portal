/**
 * Small helpers for calendar dates held as plain "YYYY-MM-DD" text.
 * Lessons are wall-clock UK dates and hours, so no time zone arithmetic is done on them.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** A date-only value in UTC, used purely for calendar arithmetic. */
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const text = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(utc(value).getTime());
export const isMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function addDays(day: string, count: number): string {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return text(date);
}

export function addMonths(month: string, count: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + count, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/** Every date in a month, in order. */
export function daysInMonth(month: string): string[] {
  const days: string[] = [];
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return days;
}

/** 0 = Sunday ... 6 = Saturday. */
export const weekdayOf = (day: string) => utc(day).getUTCDay();
export const isWeekend = (day: string) => [0, 6].includes(weekdayOf(day));

/** The Monday of the week a date falls in. */
export function mondayOf(day: string): string {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

/** Every date from one date to another, inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Today's date in the UK. */
export function todayInUK(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

/** The hour of the day in the UK right now, 0 to 23. */
export function hourInUK(now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(now));
}

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
const weekdayLong = format({ weekday: "long" });
const dayMonth = format({ day: "numeric", month: "short" });
const longDay = format({ weekday: "long", day: "numeric", month: "long" });
const monthYear = format({ month: "long", year: "numeric" });

export const weekdayName = (day: string) => weekdayLong.format(utc(day));
export const shortDay = (day: string) => dayMonth.format(utc(day));
export const longDayName = (day: string) => longDay.format(utc(day));
export const monthName = (month: string) => monthYear.format(utc(`${month}-01`));

/** "5:00pm" for 17. */
export function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00${hour < 12 ? "am" : "pm"}`;
}

/** "17:00 - 18:00", the way the time column reads on her spreadsheet. */
export const slotLabel = (hour: number) => `${pad(hour)}:00 - ${pad(hour + 1)}:00`;

const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Europe/London" });

/** "1 Dec, 6:30 pm" in UK time, for a saved moment such as when a message was sent or opened. */
export const stampUK = (iso: string) => stamp.format(new Date(iso));
