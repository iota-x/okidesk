// Finds dates in pasted text. Two paths:
//   1. detectWithAi(): Gemini structured output (only dates literally in the text).
//   2. detectWithRegex(): deterministic fallback, used when the AI fails or is not configured.
// Nothing here writes to the database: the student reviews every item first.
import { generateObject } from "ai";
import { z } from "zod";
import { DEFAULT_TZ } from "../format";
import type { DetectedItem } from "../types";

export type ImportItem = DetectedItem & {
  /** "every Monday" style items repeat weekly. */
  repeat?: "weekly";
  /** HH:MM, when the text gives a range like 10:00-12:00. */
  end_time?: string | null;
  /** YYYY-MM-DD, for events that span several days (from .ics files). */
  end_date?: string | null;
};

export type DetectContext = {
  /** Today in the student's tz, YYYY-MM-DD. */
  today: string;
  tz?: string;
  modules?: { name: string; code?: string | null }[];
};

/* ------------------------------ small date helpers ------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function validYmd(y: number, m: number, d: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
export function addDaysYmd(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function weekdayOfYmd(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const MONTH_SRC = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const WEEKDAY_SRC = "(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const monthIdx = (w: string) => MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1;
const weekdayIdx = (w: string) => WEEKDAYS.indexOf(w.slice(0, 3).toLowerCase());

/** An abbreviation like "sat" / "wed" / "may" is only a date word when capitalised. */
const isRealWord = (w: string, hasDigitContext: boolean) => (w.length > 4 || /^[A-Z]/.test(w) || hasDigitContext);

/** Month + day (+ optional year) to a full date. No year: this year, or next if it is long past. */
function resolveYmd(month: number, day: number, year: number | null, today: string): { date: string; hasYear: boolean } | null {
  const ty = Number(today.slice(0, 4));
  if (year !== null) {
    const y = year < 100 ? 2000 + year : year;
    return validYmd(y, month, day) ? { date: iso(y, month, day), hasYear: true } : null;
  }
  if (!validYmd(ty, month, day)) return null;
  let date = iso(ty, month, day);
  if (date < addDaysYmd(today, -60) && validYmd(ty + 1, month, day)) date = iso(ty + 1, month, day);
  return { date, hasYear: false };
}

/* ------------------------------ times ------------------------------ */

type TimeHit = { start: number; end: number; time: string; endTime: string | null };

function to24(h: number, min: number, ap: string | undefined): string | null {
  if (min > 59) return null;
  const a = ap?.toLowerCase().replace(/\./g, "");
  if (a) {
    if (h < 1 || h > 12) return null;
    if (a === "pm" && h < 12) h += 12;
    if (a === "am" && h === 12) h = 0;
  } else if (h > 23) return null;
  return `${pad(h)}:${pad(min)}`;
}

export function findTimes(s: string): TimeHit[] {
  const hits: TimeHit[] = [];
  const AP = "(a\\.?m\\.?|p\\.?m\\.?)";
  const range = new RegExp(`\\b(\\d{1,2})(?::(\\d{2}))?\\s*${AP}?\\s*(?:-|–|—|to|until)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*${AP}?(?![\\d:])`, "gi");
  for (const m of s.matchAll(range)) {
    const hasMarker = m[2] || m[3] || m[5] || m[6];
    if (!hasMarker) continue; // "14-16" is a day range, not a time range
    const ap1 = m[3] ?? m[6]; // "10-12pm" shares the marker
    const t1 = to24(+m[1], m[2] ? +m[2] : 0, ap1);
    const t2 = to24(+m[4], m[5] ? +m[5] : 0, m[6] ?? m[3]);
    if (t1 && t2) hits.push({ start: m.index!, end: m.index! + m[0].length, time: t1, endTime: t2 });
  }
  const single = new RegExp(`(?<![\\d:.])(\\d{1,2})(?::(\\d{2}))\\s*${AP}?(?![\\d:])|(?<![\\d:.])(\\d{1,2})\\s*${AP}(?![a-z\\d])`, "gi");
  for (const m of s.matchAll(single)) {
    const start = m.index!;
    const end = start + m[0].length;
    if (hits.some((h) => start < h.end && end > h.start)) continue;
    const t = m[1] !== undefined ? to24(+m[1], +m[2], m[3]) : to24(+m[4], 0, m[5]);
    if (t) hits.push({ start, end, time: t, endTime: null });
  }
  for (const m of s.matchAll(/\b(noon|midnight)\b/gi)) {
    hits.push({ start: m.index!, end: m.index! + m[0].length, time: m[1].toLowerCase() === "noon" ? "12:00" : "23:59", endTime: null });
  }
  return hits.sort((a, b) => a.start - b.start);
}

/* ------------------------------ dates ------------------------------ */

type DateHit = {
  start: number;
  end: number;
  date: string;
  hasYear: boolean;
  ambiguous: boolean;
  weekday: number | null; // weekday word written next to an explicit date
  mismatch: boolean; // that weekday does not match the date
  mode: "explicit" | "weekday" | "relative";
  repeat: boolean;
  range: boolean;
};

export function findDates(s: string, today: string): DateHit[] {
  const raw: DateHit[] = [];
  const push = (h: Partial<DateHit> & { start: number; end: number; date: string; hasYear: boolean }) =>
    raw.push({ ambiguous: false, weekday: null, mismatch: false, mode: "explicit", repeat: false, range: false, ...h });

  // 2026-12-14 (optionally 2026-12-14T10:30)
  for (const m of s.matchAll(/(?<![\d/.-])(\d{4})-(\d{1,2})-(\d{1,2})(?![\d])/g)) {
    if (validYmd(+m[1], +m[2], +m[3])) push({ start: m.index!, end: m.index! + m[0].length, date: iso(+m[1], +m[2], +m[3]), hasYear: true });
  }
  // 14/12/2026, 14.12.26, 12-14-2026
  for (const m of s.matchAll(/(?<![\d/.-])(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d])/g)) {
    const a = +m[1];
    const b = +m[3];
    let d = a;
    let mo = b;
    let ambiguous = false;
    if (a <= 12 && b > 12) {
      d = b;
      mo = a;
    } else if (a <= 12 && b <= 12 && a !== b) ambiguous = true; // day first (India / UK), but say so
    const y = +m[4] < 100 ? 2000 + +m[4] : +m[4];
    if (validYmd(y, mo, d)) push({ start: m.index!, end: m.index! + m[0].length, date: iso(y, mo, d), hasYear: true, ambiguous });
  }
  // 14/12 (no year): only with a slash, always low confidence
  for (const m of s.matchAll(/(?<![\d/.:-])(\d{1,2})\/(\d{1,2})(?![\d/])/g)) {
    const r = resolveYmd(+m[2], +m[1], null, today);
    if (r) push({ start: m.index!, end: m.index! + m[0].length, date: r.date, hasYear: false, ambiguous: true });
  }
  // 14 Dec, 14th of December 2026, 14-16 Dec
  const dmy = new RegExp(`(?<![\\d:])(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:]))?\\s*(?:of\\s+)?(${MONTH_SRC})\\b\\.?(?:,?\\s*(\\d{4})(?!\\d))?`, "gi");
  for (const m of s.matchAll(dmy)) {
    if (m[3].toLowerCase() === "may" && !/^M/.test(m[3]) && !m[4]) continue; // "5 may be" is not a date
    const r = resolveYmd(monthIdx(m[3]), +m[1], m[4] ? +m[4] : null, today);
    if (r) push({ start: m.index!, end: m.index! + m[0].length, date: r.date, hasYear: r.hasYear, range: Boolean(m[2]) });
  }
  // Dec 14, December 14th 2026, Dec 14-16
  const mdy = new RegExp(`\\b(${MONTH_SRC})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])(?:\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:]))?(?:,?\\s*(\\d{4})(?!\\d))?`, "gi");
  for (const m of s.matchAll(mdy)) {
    if (m[1].toLowerCase() === "may" && !/^M/.test(m[1])) continue;
    const r = resolveYmd(monthIdx(m[1]), +m[2], m[4] ? +m[4] : null, today);
    if (r) push({ start: m.index!, end: m.index! + m[0].length, date: r.date, hasYear: r.hasYear, range: Boolean(m[3]) });
  }
  // today / tonight / tomorrow
  for (const m of s.matchAll(/\b(today|tonight|tomorrow)\b/gi)) {
    push({ start: m.index!, end: m.index! + m[0].length, date: m[1].toLowerCase() === "tomorrow" ? addDaysYmd(today, 1) : today, hasYear: true, mode: "relative" });
  }

  // Drop overlaps: earlier start wins, then the longer match.
  raw.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: DateHit[] = [];
  for (const h of raw) if (!kept.some((k) => h.start < k.end && h.end > k.start)) kept.push(h);

  // A weekday written right before an explicit date belongs to it ("Monday 21 Dec").
  const wdBefore = new RegExp(`(?:^|[\\s(,])(${WEEKDAY_SRC})\\.?,?\\s*(?:the\\s+)?$`, "i");
  for (const h of kept) {
    if (h.mode !== "explicit") continue;
    const m = wdBefore.exec(s.slice(0, h.start));
    if (!m || !isRealWord(m[1], true)) continue;
    const wd = weekdayIdx(m[1]);
    h.start = h.start - m[0].length + m[0].search(/\S/);
    h.weekday = wd;
    h.mismatch = weekdayOfYmd(h.date) !== wd;
  }

  // Weekday on its own: "Monday 10am", "next Friday", "every Tuesday".
  const wd = new RegExp(`\\b(?:(next|this|coming|upcoming|every|each)\\s+)?(${WEEKDAY_SRC})s?\\b`, "gi");
  for (const m of s.matchAll(wd)) {
    const start = m.index!;
    const end = start + m[0].length;
    if (kept.some((k) => start < k.end && end > k.start)) continue;
    if (!isRealWord(m[2], false)) continue;
    const idx = weekdayIdx(m[2]);
    const todayWd = weekdayOfYmd(today);
    const delta = ((idx - todayWd + 7) % 7) || 7;
    const mod = m[1]?.toLowerCase();
    kept.push({
      start,
      end,
      date: addDaysYmd(today, delta),
      hasYear: true,
      ambiguous: false,
      weekday: idx,
      mismatch: false,
      mode: "weekday",
      repeat: mod === "every" || mod === "each" || (/day$/i.test(m[2]) && /s$/i.test(m[0])),
      range: false,
    });
  }
  return kept.sort((a, b) => a.start - b.start);
}

/* ------------------------------ kind, module, title ------------------------------ */

const RE_DEADLINE = /\b(due|deadline|submit|submission|submitted|hand[- ]?in|turn in|upload by|closes?)\b/i;
const RE_EXAM = /\b(exams?|examination|midterms?|mid[- ]terms?|viva|finals?|tests?|quiz(?:zes)?|end[- ]?sem)\b/i;
const RE_CLASS = /\b(lectures?|class(?:es)?|seminars?|labs?|tutorials?|studio|workshops?|sessions?|crit|practicals?|every|each|weekly)\b/i;
const RE_WORK = /\b(essay|report|assignment|coursework|project|draft|portfolio|worksheet|homework|presentation|proposal|reflection|paper|dissertation|prototype|review)\b/i;

export function guessKind(text: string): { kind: DetectedItem["kind"]; sure: boolean } {
  if (RE_DEADLINE.test(text)) return { kind: "deadline", sure: true };
  if (RE_EXAM.test(text)) return { kind: "exam", sure: true };
  if (RE_CLASS.test(text)) return { kind: "class", sure: true };
  if (RE_WORK.test(text)) return { kind: "deadline", sure: false };
  return { kind: "event", sure: false };
}

export function matchModule(text: string, modules: { name: string; code?: string | null }[] = []): string | null {
  const t = text.toLowerCase();
  for (const m of modules) {
    if (t.includes(m.name.toLowerCase())) return m.name;
    if (m.code && new RegExp(`\\b${m.code.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t)) return m.name;
  }
  return null;
}

const LEAD = "due|on|by|at|is|are|was|will|be|held|scheduled|for|the|date|deadline|please|note|also|and|then|from|until|till|to|starts?|begins?|takes? place";
const TRAIL = "due|on|by|at|in|is|are|was|will|be|held|scheduled|for|from|until|till|to|and|the|starts?|begins?";
const LEAD_RE = new RegExp(`^(?:[\\s\\-–—:;,.()\\[\\]•*>"“”'|]+|(?:week|wk)\\s*\\d+\\b[:.\\-–]?|\\d{1,2}[.)]\\s|(?:${LEAD})\\b)`, "i");
const TRAIL_RE = new RegExp(`(?:[\\s\\-–—:;,.()\\[\\]•*>"“”'|]+|\\b(?:${TRAIL}))$`, "i");

export function cleanTitle(raw: string): string {
  let t = raw.replace(/\s+/g, " ");
  for (let i = 0; i < 30; i++) {
    const before = t;
    t = t.replace(LEAD_RE, "").replace(TRAIL_RE, "").trim();
    if (t === before) break;
  }
  t = t.replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
  if (t.length > 80) {
    const cut = t.slice(0, 80);
    t = cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).trim() + "…";
  }
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/* ------------------------------ sentence splitting ------------------------------ */

const ABBR = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|No|Fig|vs|etc|approx|St|Sr|Jr|Inc|Ltd)|\b[a-z]\.[a-z])$/;

export function splitSentences(text: string): { text: string; prev: string }[] {
  const out: { text: string; prev: string }[] = [];
  let prevLine = "";
  for (const lineRaw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = lineRaw.replace(/^\s*(?:[-*•▪◦>]|\d{1,2}[.)])\s+/, "").replace(/\t+/g, " | ").trim();
    if (!line) continue;
    let from = 0;
    const re = /([.!?])\s+(?=[A-Z0-9"“(])/g;
    let m: RegExpExecArray | null;
    const parts: string[] = [];
    while ((m = re.exec(line))) {
      const upto = line.slice(from, m.index + 1);
      if (ABBR.test(line.slice(0, m.index))) continue;
      parts.push(upto);
      from = m.index + m[0].length;
    }
    parts.push(line.slice(from));
    for (const p of parts) if (p.trim()) out.push({ text: p.trim(), prev: prevLine });
    prevLine = line;
  }
  return out;
}

/* ------------------------------ the deterministic parser ------------------------------ */

export function detectWithRegex(text: string, ctx: DetectContext): ImportItem[] {
  const items: ImportItem[] = [];
  const seen = new Set<string>();
  for (const sentence of splitSentences(text.slice(0, 60000))) {
    const s = sentence.text;
    const dates = findDates(s, ctx.today);
    if (!dates.length) continue;
    const times = findTimes(s).filter((t) => !dates.some((d) => t.start < d.end && t.end > d.start));

    // Clause boundaries (commas, "and", dashes) that are not inside a date or time.
    const protectedSpans = [...dates, ...times].map((x) => [x.start, x.end] as const);
    const cuts: [number, number][] = [];
    for (const m of s.matchAll(/[;,]|\s(?:and|then|while|but)\s|\s[–—]\s/gi)) {
      const a = m.index!;
      const b = a + m[0].length;
      if (!protectedSpans.some(([ps, pe]) => a < pe && b > ps)) cuts.push([a, b]);
    }
    const allSpans = [...dates, ...times].sort((a, b) => a.start - b.start);
    const sentenceTitle = cleanTitle(removeSpans(s, allSpans));

    for (const d of dates) {
      let lo = 0;
      let hi = s.length;
      if (dates.length > 1) {
        for (const [a, b] of cuts) {
          if (b <= d.start) lo = b;
          if (a >= d.end) {
            hi = a;
            break;
          }
        }
      }
      const clauseSpans = allSpans.filter((x) => x.start >= lo && x.end <= hi);
      const clause = removeSpans(s.slice(lo, hi), clauseSpans.map((x) => ({ start: x.start - lo, end: x.end - lo })));
      let title = cleanTitle(clause);
      let titleFromContext = false;
      if (!title) title = sentenceTitle;
      if (!title && sentence.prev && sentence.prev.length <= 80 && !findDates(sentence.prev, ctx.today).length) {
        title = cleanTitle(sentence.prev);
        titleFromContext = Boolean(title);
      }
      const hasTitle = Boolean(title);
      if (!title) title = "Untitled";

      const tHit = times.find((t) => t.start >= lo && t.end <= hi) ?? (times.length === 1 ? times[0] : undefined);
      const kindText = `${s.slice(lo, hi)} ${sentenceTitle}`;
      const k = guessKind(kindText);
      const kind = k.sure ? k.kind : guessKind(s).kind;
      const sure = k.sure || guessKind(s).sure;

      let conf = 0.9;
      if (!d.hasYear) conf -= 0.1;
      if (d.ambiguous) conf -= 0.2;
      if (d.mode === "weekday") conf = 0.55;
      if (d.mode === "relative") conf = 0.6;
      if (d.range) conf -= 0.25;
      if (d.mismatch) conf -= 0.3;
      if (!sure) conf -= 0.2;
      if (!hasTitle) conf -= 0.3;
      if (titleFromContext) conf -= 0.1;
      if (d.mode === "explicit" && d.hasYear && d.date < addDaysYmd(ctx.today, -1)) conf = Math.min(conf, 0.5); // in the past
      conf = Math.max(0.2, Math.min(0.9, Math.round(conf * 100) / 100));

      const key = `${title.toLowerCase()}|${d.date}|${tHit?.time ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const item: ImportItem = {
        id: crypto.randomUUID(),
        title,
        date: d.date,
        time: tHit?.time ?? null,
        kind,
        module: matchModule(`${s} ${sentence.prev}`, ctx.modules),
        confidence: conf,
        accepted: true,
        snippet: s.length > 220 ? s.slice(0, 217) + "…" : s,
      };
      if (tHit?.endTime) item.end_time = tHit.endTime;
      if (d.repeat && kind !== "deadline") item.repeat = "weekly";
      items.push(item);
    }
  }
  return items.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
}

function removeSpans(s: string, spans: { start: number; end: number }[]) {
  let out = "";
  let at = 0;
  for (const sp of [...spans].sort((a, b) => a.start - b.start)) {
    if (sp.start < at) continue;
    out += s.slice(at, sp.start) + " ";
    at = sp.end;
  }
  return out + s.slice(at);
}

/* ------------------------------ AI path ------------------------------ */

const aiSchema = z.object({
  items: z.array(
    z.object({
      title: z.string().describe("Short name of the thing, e.g. 'Essay 2'. Not a sentence."),
      date: z.string().describe("YYYY-MM-DD"),
      time: z.string().nullable().describe("HH:MM in 24 hour time, or null if the text gives no time"),
      kind: z.enum(["deadline", "class", "exam", "event"]),
      module: z.string().nullable().describe("One of the listed module names if the text clearly refers to it, else null"),
      confidence: z.number().describe("0 to 1. Below 0.7 if the date or the meaning is unclear"),
      snippet: z.string().describe("The exact words from the text this came from, copied verbatim, max 200 characters"),
    }),
  ),
});

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export async function detectWithAi(text: string, ctx: DetectContext): Promise<ImportItem[]> {
  // Imported lazily: the model file is server-only, and the unit tests never touch it.
  const { withModelFallback } = await import("../ai/model");
  const tz = ctx.tz ?? DEFAULT_TZ;
  const todayWd = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekdayOfYmd(ctx.today)];
  const mods = (ctx.modules ?? []).map((m) => m.name);
  const body = text.slice(0, 30000);
  const prompt = [
    "You extract calendar items from a student's text (a syllabus, module outline, email or chat message).",
    `Today is ${todayWd} ${ctx.today}. The student's time zone is ${tz}.`,
    mods.length ? `The student's modules: ${mods.join("; ")}.` : "The student has no modules set up.",
    "",
    "Rules:",
    "- Only extract dates literally present in the text. Never invent a date, time, title or item. If unsure, leave it out.",
    "- Resolve relative phrases (\"next Friday\", \"tomorrow\") from today's date. If a date has no year, use the next occurrence on or after today.",
    "- deadline = something to hand in or complete by a date. exam = exam, test, quiz, viva. class = lecture, lab, seminar, studio, tutorial. event = anything else.",
    "- time is null unless the text states one. For a deadline with no stated time use null.",
    "- snippet must be copied word for word from the text.",
    "- Set confidence below 0.7 when the date, the year or what it refers to is ambiguous.",
    "- If the text has no dates, return an empty list.",
    "",
    "TEXT:",
    '"""',
    body,
    '"""',
  ].join("\n");

  const { object } = await withModelFallback((m) => generateObject({ model: m, schema: aiSchema, prompt }));
  const haystack = norm(body);
  const out: ImportItem[] = [];
  const seen = new Set<string>();
  for (const it of object.items) {
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(it.date);
    if (!dm || !validYmd(+dm[1], +dm[2], +dm[3])) continue;
    const time = it.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(it.time) ? it.time : null;
    const title = it.title.trim().slice(0, 100);
    if (!title) continue;
    let confidence = Math.max(0, Math.min(1, Number.isFinite(it.confidence) ? it.confidence : 0.6));
    const snippet = it.snippet.trim().slice(0, 220);
    // Guard against made-up items: the quoted words must exist in the source text.
    if (!snippet || !haystack.includes(norm(snippet))) confidence = Math.min(confidence, 0.4);
    const key = `${title.toLowerCase()}|${it.date}|${time ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const modName = it.module ? (ctx.modules ?? []).find((m) => m.name.toLowerCase() === it.module!.toLowerCase())?.name ?? null : null;
    out.push({ id: crypto.randomUUID(), title, date: it.date, time, kind: it.kind, module: modName, confidence: Math.round(confidence * 100) / 100, accepted: true, snippet });
  }
  return out.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
}

/** AI first (when configured), regex when it fails, is not configured or finds nothing. */
export async function detectDates(text: string, ctx: DetectContext, opts: { useAi?: boolean } = {}): Promise<{ items: ImportItem[]; method: "ai" | "regex"; note?: string }> {
  let note: string | undefined;
  if (opts.useAi !== false && process.env.GEMINI_API_KEY) {
    try {
      const items = await detectWithAi(text, ctx);
      if (items.length) return { items, method: "ai" };
    } catch {
      note = "The AI service was busy, so we used the built-in date finder instead. Check each item.";
    }
  } else if (opts.useAi !== false) {
    note = "AI is not set up, so we used the built-in date finder. Check each item.";
  }
  return { items: detectWithRegex(text, ctx), method: "regex", note };
}
