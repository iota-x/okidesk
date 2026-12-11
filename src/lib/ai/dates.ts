// Pure date helpers for the AI tools. Everything is in the student's time zone.
import { addDays, weekdayMon0 } from "@/lib/calendar";
import { DEFAULT_TZ, isoToLocal, localToISO } from "@/lib/format";

export type DeadlineRange = "this_week" | "next_7_days" | "next_30_days" | "overdue" | "all";
export const DEADLINE_RANGES: DeadlineRange[] = ["this_week", "next_7_days", "next_30_days", "overdue", "all"];

export type ResolvedRange = {
  /** inclusive lower bound (ISO) or null */
  fromISO: string | null;
  /** exclusive upper bound (ISO) or null */
  toISO: string | null;
  /** only unfinished items that are already late */
  overdueOnly: boolean;
  label: string;
};

export function todayKey(now: Date, tz: string = DEFAULT_TZ) {
  return isoToLocal(now.toISOString(), tz).date;
}

/** Turn a named range into UTC bounds, computed from local midnight in tz. */
export function resolveRange(range: DeadlineRange, now: Date, tz: string = DEFAULT_TZ): ResolvedRange {
  const today = todayKey(now, tz);
  const startOfToday = localToISO(today, "00:00", tz);
  const startOf = (key: string) => localToISO(key, "00:00", tz);
  switch (range) {
    case "this_week": {
      const sunday = addDays(today, 6 - weekdayMon0(today));
      return { fromISO: startOfToday, toISO: startOf(addDays(sunday, 1)), overdueOnly: false, label: `today to Sunday ${sunday}` };
    }
    case "next_7_days":
      return { fromISO: startOfToday, toISO: startOf(addDays(today, 7)), overdueOnly: false, label: `${today} to ${addDays(today, 6)}` };
    case "next_30_days":
      return { fromISO: startOfToday, toISO: startOf(addDays(today, 30)), overdueOnly: false, label: `${today} to ${addDays(today, 29)}` };
    case "overdue":
      return { fromISO: null, toISO: now.toISOString(), overdueOnly: true, label: "already past due and not done" };
    default:
      return { fromISO: null, toISO: null, overdueOnly: false, label: "all dates" };
  }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDayKey = (s: unknown): s is string => {
  if (typeof s !== "string" || !DAY_RE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; // rejects 2026-02-30
};

/** Event window in local day keys: defaults to today + 7 days, swapped if reversed, capped at 62 days. */
export function eventWindow(from: string | undefined, to: string | undefined, today: string) {
  let a = isDayKey(from) ? from : today;
  let b = isDayKey(to) ? to : addDays(a, 7);
  if (b < a) [a, b] = [b, a];
  const max = addDays(a, 62);
  if (b > max) b = max;
  return { from: a, to: b };
}

/**
 * Keep plan step dates that fall between today and the deadline (local day keys).
 * Dates outside the window or malformed become null so we never invent a date.
 */
export function sanitizeStepDate(date: string | null | undefined, today: string, deadlineDay: string | null): string | null {
  if (!isDayKey(date)) return null;
  if (date < today) return null;
  if (deadlineDay && date > deadlineDay) return null;
  return date;
}
