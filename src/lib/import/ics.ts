// Small iCalendar (.ics) parser. Pure functions, no server-only imports, so it is unit-tested.
// Handles: line unfolding, VEVENT, SUMMARY / LOCATION / DESCRIPTION, DTSTART / DTEND in UTC (Z),
// floating and TZID form, all-day (VALUE=DATE), and RRULE FREQ=WEEKLY (INTERVAL=1, UNTIL / COUNT,
// BYDAY). Other recurrences are kept as a single first occurrence, never expanded or invented.
import { DEFAULT_TZ, isoToLocal, localToISO } from "../format";

export type IcsEvent = {
  uid: string;
  title: string;
  location: string | null;
  notes: string | null;
  startsAt: string; // ISO (UTC)
  endsAt: string | null;
  allDay: boolean;
  repeat: "none" | "weekly";
  repeatUntil: string | null; // YYYY-MM-DD in the student's tz
  /** Set when the calendar repeats in a way we cannot store (daily, monthly, every 2 weeks...). */
  unsupportedRepeat?: boolean;
};

type Prop = { name: string; params: Record<string, string>; value: string };

function unfold(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n[ \t]/g, "");
}

function unescapeText(v: string) {
  return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
}

function parseLine(line: string): Prop | null {
  // NAME;PARAM=a;PARAM2="b:c":value  (a colon inside quotes is not the separator)
  let inQuote = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuote = !inQuote;
    else if (ch === ":" && !inQuote) {
      colon = i;
      break;
    }
  }
  if (colon < 1) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...rawParams] = head.split(";");
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: name.toUpperCase(), params, value };
}

function validTz(tz: string | undefined) {
  if (!tz) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

type Stamp = { iso: string; allDay: boolean; date: string; time: string | null };

/** Parse a DTSTART / DTEND / UNTIL value into an instant. */
function parseStamp(p: Prop, fallbackTz: string): Stamp | null {
  const v = p.value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const dateOnly = m[4] === undefined || p.params.VALUE === "DATE";
  if (dateOnly) return { iso: localToISO(date, "00:00", fallbackTz), allDay: true, date, time: null };
  const time = `${m[4]}:${m[5]}`;
  if (m[7]) {
    const iso = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0))).toISOString();
    return { iso, allDay: false, date, time };
  }
  const tz = validTz(p.params.TZID) ?? fallbackTz;
  return { iso: localToISO(date, time, tz), allDay: false, date, time };
}

function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
const weekdayOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export function parseIcs(text: string, opts: { tz?: string } = {}): IcsEvent[] {
  const tz = opts.tz ?? DEFAULT_TZ;
  const lines = unfold(text).split("\n");
  const out: IcsEvent[] = [];
  let cur: Prop[] | null = null;
  let depth = 0; // nested components (VALARM) inside a VEVENT
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    const up = line.toUpperCase();
    if (up === "BEGIN:VEVENT") {
      cur = [];
      depth = 0;
      continue;
    }
    if (!cur) continue;
    if (up.startsWith("BEGIN:")) {
      depth++;
      continue;
    }
    if (up === "END:VEVENT") {
      const ev = buildEvent(cur, tz);
      if (ev) out.push(...ev);
      cur = null;
      continue;
    }
    if (up.startsWith("END:")) {
      depth--;
      continue;
    }
    if (depth > 0) continue;
    const prop = parseLine(line);
    if (prop) cur.push(prop);
  }
  return out;
}

function buildEvent(props: Prop[], tz: string): IcsEvent[] | null {
  const get = (n: string) => props.find((p) => p.name === n);
  if (get("RECURRENCE-ID")) return null; // an edit of one occurrence of a series; the series carries the event
  if (get("STATUS")?.value.toUpperCase() === "CANCELLED") return null;
  const startProp = get("DTSTART");
  if (!startProp) return null;
  const start = parseStamp(startProp, tz);
  if (!start) return null;
  const endProp = get("DTEND");
  let end = endProp ? parseStamp(endProp, tz) : null;
  let endsAt: string | null = null;
  if (start.allDay) {
    // DTEND is exclusive for all-day events: only keep it when the event spans several days.
    if (end && end.date > addDays(start.date, 1)) endsAt = localToISO(addDays(end.date, -1), "23:59", tz);
  } else if (end && end.iso > start.iso) endsAt = end.iso;
  else end = null;

  const title = unescapeText(get("SUMMARY")?.value ?? "") || "Untitled event";
  const location = unescapeText(get("LOCATION")?.value ?? "") || null;
  const notes = unescapeText(get("DESCRIPTION")?.value ?? "") || null;
  const uid = (get("UID")?.value ?? "").trim() || `${title}@${start.iso}`;

  const base: IcsEvent = { uid, title, location, notes, startsAt: start.iso, endsAt, allDay: start.allDay, repeat: "none", repeatUntil: null };

  const rule = get("RRULE");
  if (!rule) return [base];
  const r: Record<string, string> = {};
  for (const part of rule.value.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) r[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1);
  }
  const interval = Number(r.INTERVAL ?? 1);
  if (r.FREQ !== "WEEKLY" || interval !== 1) return [{ ...base, unsupportedRepeat: true }];

  let until: string | null = null;
  if (r.UNTIL) {
    const u = parseStamp({ name: "UNTIL", params: {}, value: r.UNTIL }, tz);
    if (u) until = u.allDay ? u.date : isoToLocal(u.iso, tz).date;
  }
  const startLocalDate = start.allDay ? start.date : isoToLocal(start.iso, tz).date;
  if (!until && r.COUNT) {
    const count = Number(r.COUNT);
    if (count > 0) until = addDays(startLocalDate, 7 * (count - 1));
  }

  const byday = (r.BYDAY ?? "")
    .split(",")
    .map((d) => d.replace(/^[+-]?\d+/, "").toUpperCase())
    .filter((d) => DAYS.includes(d));
  const days = Array.from(new Set(byday));
  if (days.length <= 1) return [{ ...base, repeat: "weekly", repeatUntil: until }];

  // "Mon, Wed, Fri": one weekly row per weekday, first occurrence on or after DTSTART.
  const startMs = new Date(start.iso).getTime();
  const durMs = endsAt ? new Date(endsAt).getTime() - startMs : null;
  const startWd = weekdayOf(startLocalDate);
  return days.map((code) => {
    const delta = (DAYS.indexOf(code) - startWd + 7) % 7;
    const date = addDays(startLocalDate, delta);
    const time = start.allDay ? "00:00" : isoToLocal(start.iso, tz).time;
    const iso = delta === 0 ? start.iso : localToISO(date, time, tz);
    return {
      ...base,
      uid: `${uid}#${code}`,
      startsAt: iso,
      endsAt: durMs === null ? null : new Date(new Date(iso).getTime() + durMs).toISOString(),
      repeat: "weekly" as const,
      repeatUntil: until,
    };
  });
}
