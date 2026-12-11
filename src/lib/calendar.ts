// Pure calendar helpers: expand weekly classes into occurrences, merge in
// deadlines, group by day, sort by urgency, build the month grid.
// No server-only imports so it can be unit-tested.
import { DEFAULT_TZ, isoToLocal, localToISO } from "./format";
import type { CalEvent, Deadline, DeadlineStatus } from "./types";

export type ItemKind = "class" | "event" | "exam" | "other" | "deadline";

export type CalItem = {
  /** unique per occurrence (event id + day) */
  key: string;
  id: string;
  kind: ItemKind;
  title: string;
  moduleId: string | null;
  startsAt: string;
  endsAt: string | null;
  /** local day in the student's time zone, YYYY-MM-DD */
  day: string;
  href: string;
  location: string | null;
  allDay: boolean;
  repeats: boolean;
  status?: DeadlineStatus;
};

export const KIND_LABEL: Record<ItemKind, string> = {
  class: "Class",
  event: "Event",
  exam: "Exam",
  other: "Other",
  deadline: "Deadline",
};

const DAY = 86400000;

function utc(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function keyOf(ms: number) {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/** "2026-12-14" + 3 -> "2026-12-17" (pure calendar arithmetic, no time zones). */
export function addDays(key: string, n: number) {
  return keyOf(utc(key) + n * DAY);
}
export function daysBetween(a: string, b: string) {
  return Math.round((utc(b) - utc(a)) / DAY);
}
/** Monday = 0 ... Sunday = 6 */
export function weekdayMon0(key: string) {
  return (new Date(utc(key)).getUTCDay() + 6) % 7;
}

/**
 * Occurrences of one event inside [fromKey, toKey] (inclusive local days).
 * One-off events return themselves if they fall in range. Weekly events repeat
 * on the same local wall-clock time every 7 days (so DST changes don't shift
 * them) until `repeat_until` (inclusive).
 */
export function expandEvent(ev: CalEvent, fromKey: string, toKey: string, tz: string = DEFAULT_TZ): CalItem[] {
  const base = isoToLocal(ev.starts_at, tz);
  const mk = (day: string, startsAt: string, endsAt: string | null): CalItem => ({
    key: `${ev.id}:${day}`,
    id: ev.id,
    kind: ev.kind,
    title: ev.title,
    moduleId: ev.module_id,
    startsAt,
    endsAt,
    day,
    href: `/calendar/events/${ev.id}`,
    location: ev.location,
    allDay: ev.all_day,
    repeats: ev.repeat === "weekly",
  });
  const duration = ev.ends_at ? new Date(ev.ends_at).getTime() - new Date(ev.starts_at).getTime() : null;
  if (ev.repeat !== "weekly") {
    return base.date >= fromKey && base.date <= toKey ? [mk(base.date, ev.starts_at, ev.ends_at)] : [];
  }
  const out: CalItem[] = [];
  const until = ev.repeat_until ?? null;
  const firstN = base.date >= fromKey ? 0 : Math.ceil(daysBetween(base.date, fromKey) / 7);
  for (let n = firstN; n < firstN + 400; n++) {
    const day = addDays(base.date, n * 7);
    if (day > toKey || (until && day > until)) break;
    const startsAt = n === 0 ? ev.starts_at : localToISO(day, base.time, tz);
    const endsAt = duration === null ? null : new Date(new Date(startsAt).getTime() + duration).toISOString();
    out.push(mk(day, startsAt, endsAt));
  }
  return out;
}

/** Events (expanded) and deadlines merged, in [fromKey, toKey], sorted by start. */
export function buildItems(opts: { events: CalEvent[]; deadlines: Deadline[]; fromKey: string; toKey: string; tz?: string }): CalItem[] {
  const tz = opts.tz ?? DEFAULT_TZ;
  const items: CalItem[] = [];
  for (const ev of opts.events) items.push(...expandEvent(ev, opts.fromKey, opts.toKey, tz));
  for (const d of opts.deadlines) {
    const day = isoToLocal(d.due_at, tz).date;
    if (day < opts.fromKey || day > opts.toKey) continue;
    items.push({
      key: `d:${d.id}`,
      id: d.id,
      kind: "deadline",
      title: d.title,
      moduleId: d.module_id,
      startsAt: d.due_at,
      endsAt: null,
      day,
      href: `/briefs/${d.id}`,
      location: null,
      allDay: false,
      repeats: false,
      status: d.status,
    });
  }
  return items.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.title.localeCompare(b.title));
}

export function groupByDay<T extends { day: string }>(items: T[]): { day: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const list = map.get(it.day);
    if (list) list.push(it);
    else map.set(it.day, [it]);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, list]) => ({ day, items: list }));
}

/** Open work first (overdue, then soonest), finished work last. */
export function sortDeadlines<T extends Pick<Deadline, "due_at" | "status">>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const da = a.status === "done" ? 1 : 0;
    const db = b.status === "done" ? 1 : 0;
    if (da !== db) return da - db;
    return a.due_at.localeCompare(b.due_at);
  });
}

export type GridCell = { day: string; inMonth: boolean };
/** Weeks (Mon..Sun) covering the month. */
export function monthGrid(year: number, month0: number): GridCell[][] {
  const first = keyOf(Date.UTC(year, month0, 1));
  const last = keyOf(Date.UTC(year, month0 + 1, 0));
  const start = addDays(first, -weekdayMon0(first));
  const weeks: GridCell[][] = [];
  let cur = start;
  while (cur <= last || weeks.length === 0) {
    const week: GridCell[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(cur, i);
      week.push({ day, inMonth: day.slice(0, 7) === first.slice(0, 7) });
    }
    weeks.push(week);
    cur = addDays(cur, 7);
  }
  return weeks;
}

/** "2026-11" -> {year, month0}; falls back to the month of fallbackKey. */
export function parseMonth(param: string | undefined, fallbackKey: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(param ?? "");
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month0: Number(m[2]) - 1 };
  return { year: Number(fallbackKey.slice(0, 4)), month0: Number(fallbackKey.slice(5, 7)) - 1 };
}
export function monthParam(year: number, month0: number) {
  return `${year}-${String(month0 + 1).padStart(2, "0")}`;
}
export function shiftMonth(year: number, month0: number, delta: number) {
  const t = year * 12 + month0 + delta;
  return { year: Math.floor(t / 12), month0: ((t % 12) + 12) % 12 };
}
export function isDayKey(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s));
}

/** "Tue, Nov 24" in the student's time zone. */
export function dayLabel(iso: string, tz: string = DEFAULT_TZ) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(new Date(iso));
}
