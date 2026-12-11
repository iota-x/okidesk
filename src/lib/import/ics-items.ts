// Turns parsed .ics events into review items (same shape as detected dates).
import { DEFAULT_TZ, isoToLocal } from "../format";
import { addDaysYmd, guessKind, matchModule, type DetectContext, type ImportItem } from "./detect";
import type { IcsEvent } from "./ics";

/** Old non-repeating events are not worth importing; keep anything still relevant. */
export function isRelevant(e: IcsEvent, today: string, tz: string) {
  const cutoff = addDaysYmd(today, -30);
  const endIso = e.endsAt ?? e.startsAt;
  if (e.repeat === "weekly") return !e.repeatUntil || e.repeatUntil >= cutoff;
  return isoToLocal(endIso, tz).date >= cutoff;
}

export function eventKind(title: string): "class" | "exam" | "event" {
  const k = guessKind(title).kind;
  return k === "class" || k === "exam" ? k : "event";
}

export function icsToItems(events: IcsEvent[], ctx: DetectContext, max = 300): ImportItem[] {
  const tz = ctx.tz ?? DEFAULT_TZ;
  const out: ImportItem[] = [];
  for (const e of events) {
    if (!isRelevant(e, ctx.today, tz)) continue;
    const s = isoToLocal(e.startsAt, tz);
    const en = e.endsAt ? isoToLocal(e.endsAt, tz) : null;
    const item: ImportItem = {
      id: crypto.randomUUID(),
      title: e.title.slice(0, 120),
      date: s.date,
      time: e.allDay ? null : s.time,
      kind: eventKind(e.title),
      module: matchModule(`${e.title} ${e.location ?? ""}`, ctx.modules),
      confidence: 0.95,
      accepted: true,
      snippet: [e.title, e.location, e.unsupportedRepeat ? "Repeats in the calendar in a way Okidesk can't store; only the first date is added." : null].filter(Boolean).join(" · ").slice(0, 220),
    };
    if (en && en.date === s.date && !e.allDay) item.end_time = en.time;
    else if (en && en.date !== s.date) item.end_date = en.date;
    if (e.repeat === "weekly") item.repeat = "weekly";
    out.push(item);
    if (out.length >= max) break;
  }
  return out.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
}
