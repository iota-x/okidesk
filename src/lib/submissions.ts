// Pure helpers for the Submit flow (no server/browser APIs, so they are unit-tested).
//
// The honest model: Okidesk never hands anything in. A submission is a prepared
// package. "scheduled" means Okidesk reminds the student; "submitted" is only set
// when the student says so.
import type { DestinationKind, Submission, SubmissionStatus } from "./types";

export const REMIND_CHOICES = [10, 30, 60] as const;
export const DEFAULT_REMIND = 30;
export const SNOOZE_MINUTES = 10;
export const DEFAULT_LEAD_HOURS = 2;

const MIN = 60000;

export const DESTINATION_KINDS: { value: DestinationKind; label: string; hint: string }[] = [
  { value: "portal", label: "Portal", hint: "Moodle, Canvas, Blackboard or your college portal" },
  { value: "drive", label: "Drive folder", hint: "A shared Google Drive folder" },
  { value: "email", label: "Email", hint: "Your tutor's email address" },
  { value: "in_person", label: "In person", hint: "Print it and hand it in" },
];

export function destinationKindLabel(kind: DestinationKind) {
  return DESTINATION_KINDS.find((k) => k.value === kind)?.label ?? kind;
}

export const NO_HAND_IN_COPY = "Okidesk won't hand this in for you.";

/* ---------------- status ---------------- */

/** When the reminder should fire (ms), or null if the submission has no time. */
export function reminderAtMs(s: Pick<Submission, "scheduled_for" | "remind_minutes">): number | null {
  if (!s.scheduled_for) return null;
  return new Date(s.scheduled_for).getTime() - Math.max(0, s.remind_minutes) * MIN;
}

/** A scheduled submission whose reminder time has passed and that is not handed in yet. */
export function isReadyToHandIn(s: Pick<Submission, "status" | "scheduled_for" | "remind_minutes">, now = Date.now()) {
  if (s.status !== "scheduled") return false;
  const at = reminderAtMs(s);
  return at !== null && at <= now;
}

export type SubmissionBuckets<T> = {
  scheduled: T[];
  ready: T[];
  drafts: T[];
  submitted: T[];
  graded: T[];
  cancelled: T[];
};

/** Splits submissions into the sections of the history screen. Soonest first for open ones, newest first for finished ones. */
export function groupSubmissions<T extends Pick<Submission, "status" | "scheduled_for" | "remind_minutes" | "submitted_at" | "updated_at">>(
  list: T[],
  now = Date.now(),
): SubmissionBuckets<T> {
  const out: SubmissionBuckets<T> = { scheduled: [], ready: [], drafts: [], submitted: [], graded: [], cancelled: [] };
  for (const s of list) {
    if (s.status === "scheduled") (isReadyToHandIn(s, now) ? out.ready : out.scheduled).push(s);
    else if (s.status === "draft") out.drafts.push(s);
    else if (s.status === "submitted") out.submitted.push(s);
    else if (s.status === "graded") out.graded.push(s);
    else out.cancelled.push(s);
  }
  const at = (s: T) => (s.scheduled_for ? new Date(s.scheduled_for).getTime() : Infinity);
  out.scheduled.sort((a, b) => at(a) - at(b));
  out.ready.sort((a, b) => at(a) - at(b));
  const recent = (s: T) => new Date(s.submitted_at ?? s.updated_at).getTime();
  out.submitted.sort((a, b) => recent(b) - recent(a));
  out.graded.sort((a, b) => recent(b) - recent(a));
  out.cancelled.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  out.drafts.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  return out;
}

export function statusLabel(status: SubmissionStatus, ready = false) {
  if (status === "scheduled" && ready) return "Ready to hand in";
  return { draft: "Draft", scheduled: "Scheduled", submitted: "Submitted", graded: "Graded", cancelled: "Cancelled" }[status];
}

/** "Hand in now" is stored as a draft with remind_minutes 0 and no time. */
export function isHandInNow(s: Pick<Submission, "scheduled_for" | "remind_minutes">) {
  return !s.scheduled_for && s.remind_minutes === 0;
}

/** Which setup step a draft still needs. */
export function nextDraftStep(s: Pick<Submission, "destination_id" | "scheduled_for" | "remind_minutes" | "file_ids">): "files" | "destination" | "schedule" | "review" {
  if (s.file_ids.length === 0) return "files";
  if (!s.destination_id) return "destination";
  if (!s.scheduled_for && s.remind_minutes !== 0) return "schedule";
  return "review";
}

/* ---------------- schedule ---------------- */

/** Default hand-in time: two hours before the deadline, or 15 minutes from now if that is already past. */
export function defaultScheduleMs(dueIso: string | null, now = Date.now()) {
  const soon = Math.ceil((now + 15 * MIN) / (5 * MIN)) * 5 * MIN;
  if (!dueIso) return soon;
  const target = new Date(dueIso).getTime() - DEFAULT_LEAD_HOURS * 3600000;
  return target > now ? target : soon;
}

/**
 * Returns an error that names the problem and the fix, or null when the time is fine.
 * scheduledIso must be a valid ISO string; dueIso is the assignment deadline (if any).
 */
export function validateSchedule(scheduledIso: string, dueIso: string | null, now = Date.now(), fmtDue?: (iso: string) => string): string | null {
  const t = new Date(scheduledIso).getTime();
  if (Number.isNaN(t)) return "Pick a date and a time for the hand-in.";
  if (t <= now) return "That time has already passed. Pick a time later than now, or choose Hand in now.";
  if (dueIso) {
    const due = new Date(dueIso).getTime();
    if (t >= due) return `That is at or after the deadline${fmtDue ? ` (${fmtDue(dueIso)})` : ""}. Pick a time before it.`;
  }
  return null;
}

export function reminderLabel(minutes: number) {
  if (minutes <= 0) return "No reminder";
  if (minutes === 60) return "1 hour before";
  if (minutes > 60 && minutes % 60 === 0) return `${minutes / 60} hours before`;
  return `${minutes} minutes before`;
}

/* ---------------- destination ---------------- */

const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;

export function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && Boolean(u.hostname.includes("."));
  } catch {
    return false;
  }
}

export function isEmail(v: string) {
  return EMAIL_RE.test(v.trim());
}

export type DestinationInput = { kind: DestinationKind; label: string; target?: string | null; instructions?: string | null };

/** Returns { field, message } for the first problem, or null. */
export function validateDestination(d: DestinationInput): { field: "label" | "target" | "instructions"; message: string } | null {
  if (!d.label.trim()) return { field: "label", message: "Give this place a name, for example 'UX Studio Moodle'." };
  const target = (d.target ?? "").trim();
  if (d.kind === "portal" || d.kind === "drive") {
    if (!target) return { field: "target", message: d.kind === "drive" ? "Paste the link to the shared folder." : "Paste the link to the hand-in page." };
    if (!isHttpUrl(target)) return { field: "target", message: "That doesn't look like a web link. Start it with https:// and include the full address." };
  }
  if (d.kind === "email") {
    if (!target) return { field: "target", message: "Enter your tutor's email address." };
    if (!isEmail(target)) return { field: "target", message: "That email address looks incomplete. Use the form name@university.edu." };
  }
  if (d.kind === "in_person" && !(d.instructions ?? "").trim() && !target) {
    return { field: "instructions", message: "Say where to hand it in, for example 'Room B-204, give it to the course office'." };
  }
  return null;
}

/** A mailto: link. The student attaches the file and sends it from their own mail app. */
export function buildMailto({ to, subject, body }: { to: string; subject: string; body?: string }) {
  const q: string[] = [`subject=${encodeURIComponent(subject)}`];
  if (body) q.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?${q.join("&")}`;
}

/* ---------------- calendar (.ics) ---------------- */

const icsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds lines longer than 75 octets as RFC 5545 asks. */
function fold(line: string) {
  if (line.length <= 73) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 73));
  rest = rest.slice(73);
  while (rest.length) {
    parts.push(" " + rest.slice(0, 72));
    rest = rest.slice(72);
  }
  return parts.join("\r\n");
}

/** One event at the hand-in time, with an alarm `remindMinutes` before it. */
export function buildIcs(o: { uid: string; title: string; startsAt: string; remindMinutes: number; description?: string; url?: string; now?: number }) {
  const start = new Date(o.startsAt).getTime();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Okidesk//Submissions//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${o.uid}@okidesk`,
    `DTSTAMP:${icsDate(o.now ?? Date.now())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(start + 15 * MIN)}`,
    `SUMMARY:${icsEscape(`Hand in: ${o.title}`)}`,
  ];
  if (o.description) lines.push(`DESCRIPTION:${icsEscape(o.description)}`);
  if (o.url) lines.push(`URL:${o.url}`);
  if (o.remindMinutes > 0) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(`Hand in ${o.title}`)}`, `TRIGGER:-PT${Math.round(o.remindMinutes)}M`, "END:VALARM");
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/* ---------------- countdown ---------------- */

/** "2d 4h", "3h 20m", "12m", or "overdue by 1h 5m". */
export function countdownLabel(targetIso: string, now = Date.now()) {
  const diff = new Date(targetIso).getTime() - now;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const body = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return diff < 0 ? `overdue by ${body}` : body;
}
