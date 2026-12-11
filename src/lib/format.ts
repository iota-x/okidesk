// Date helpers. All formatting is done in the student's time zone (cookie "tz",
// set by the browser), never the server's (Vercel runs in UTC).

export const DEFAULT_TZ = "Asia/Kolkata";

function parts(d: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(d)) if (p.type !== "literal") o[p.type] = Number(p.value);
  return { y: o.year, m: o.month, d: o.day, h: o.hour === 24 ? 0 : o.hour, min: o.minute, s: o.second };
}

/** Offset in minutes of tz at instant d (e.g. +330 for IST). */
export function tzOffset(d: Date, tz: string) {
  const p = parts(d, tz);
  return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - d.getTime()) / 60000;
}

/** "2026-12-14" + "23:00" in tz -> ISO string (UTC). */
export function localToISO(date: string, time: string | null | undefined, tz: string = DEFAULT_TZ) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "23:59").split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const off = tzOffset(guess, tz);
  return new Date(guess.getTime() - off * 60000).toISOString();
}

/** ISO -> { date: "YYYY-MM-DD", time: "HH:MM" } in tz (for form defaults). */
export function isoToLocal(iso: string, tz: string = DEFAULT_TZ) {
  const p = parts(new Date(iso), tz);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, time: `${pad(p.h)}:${pad(p.min)}` };
}

export function dayKey(iso: string | Date, tz: string = DEFAULT_TZ) {
  return isoToLocal(typeof iso === "string" ? iso : iso.toISOString(), tz).date;
}

const fmt = (tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: tz, ...o });

/** "Wed 11:00 PM" within 6 days, else "Mon, Nov 23 · 11:00 PM". */
export function dueLabel(iso: string, tz: string = DEFAULT_TZ, now = new Date()) {
  const d = new Date(iso);
  const days = (d.getTime() - now.getTime()) / 86400000;
  const time = fmt(tz, { hour: "numeric", minute: "2-digit" }).format(d);
  if (days > -1 && days < 6) return `${fmt(tz, { weekday: "short" }).format(d)} ${time}`;
  return `${fmt(tz, { weekday: "short", month: "short", day: "numeric" }).format(d)} · ${time}`;
}

export function shortDay(iso: string, tz: string = DEFAULT_TZ) {
  return fmt(tz, { weekday: "short" }).format(new Date(iso));
}
export function dayHeading(iso: string, tz: string = DEFAULT_TZ) {
  return fmt(tz, { weekday: "short", month: "short", day: "numeric" }).format(new Date(iso)).toUpperCase();
}
export function timeLabel(iso: string, tz: string = DEFAULT_TZ) {
  return fmt(tz, { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
export function dateLabel(iso: string, tz: string = DEFAULT_TZ) {
  return fmt(tz, { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}
export function monthLabel(year: number, month0: number) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month0, 1)));
}

/** "in 3 days", "2 hours ago", "overdue by 1 day" */
export function relative(iso: string, now = new Date()) {
  const ms = new Date(iso).getTime() - now.getTime();
  const abs = Math.abs(ms);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 3600000) return rtf.format(Math.round(ms / 60000), "minute");
  if (abs < 86400000) return rtf.format(Math.round(ms / 3600000), "hour");
  return rtf.format(Math.round(ms / 86400000), "day");
}

/** Urgency bucket used for sorting + colouring deadlines. */
export function urgency(iso: string, now = new Date()): "overdue" | "today" | "soon" | "later" {
  const h = (new Date(iso).getTime() - now.getTime()) / 3600000;
  if (h < 0) return "overdue";
  if (h < 24) return "today";
  if (h < 24 * 7) return "soon";
  return "later";
}

export function bytes(n: number | null | undefined) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
