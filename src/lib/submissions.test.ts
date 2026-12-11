import { describe, expect, it } from "vitest";
import {
  buildIcs,
  buildMailto,
  countdownLabel,
  defaultScheduleMs,
  groupSubmissions,
  isHandInNow,
  isReadyToHandIn,
  nextDraftStep,
  reminderAtMs,
  reminderLabel,
  validateDestination,
  validateSchedule,
} from "./submissions";

const NOW = Date.parse("2026-12-11T10:00:00Z");
const iso = (offsetMin: number) => new Date(NOW + offsetMin * 60000).toISOString();
const sub = (o: Partial<Parameters<typeof groupSubmissions>[0][number]>) => ({
  status: "scheduled" as const,
  scheduled_for: iso(120),
  remind_minutes: 30,
  submitted_at: null,
  updated_at: iso(-10),
  ...o,
});

describe("reminders", () => {
  it("fires remind_minutes before the scheduled time", () => {
    expect(reminderAtMs({ scheduled_for: iso(60), remind_minutes: 30 })).toBe(NOW + 30 * 60000);
    expect(reminderAtMs({ scheduled_for: null, remind_minutes: 30 })).toBeNull();
  });
  it("is ready only for scheduled submissions past the reminder time", () => {
    expect(isReadyToHandIn(sub({ scheduled_for: iso(20) }), NOW)).toBe(true);
    expect(isReadyToHandIn(sub({ scheduled_for: iso(31) }), NOW)).toBe(false);
    expect(isReadyToHandIn(sub({ scheduled_for: iso(-5), status: "submitted" }), NOW)).toBe(false);
  });
});

describe("groupSubmissions", () => {
  it("puts each status in its own section", () => {
    const g = groupSubmissions(
      [
        sub({ scheduled_for: iso(300) }),
        sub({ scheduled_for: iso(100) }),
        sub({ scheduled_for: iso(10) }),
        sub({ status: "draft", scheduled_for: null }),
        sub({ status: "submitted" }),
        sub({ status: "graded" }),
        sub({ status: "cancelled" }),
      ],
      NOW,
    );
    expect(g.scheduled.map((s) => s.scheduled_for)).toEqual([iso(100), iso(300)]);
    expect(g.ready).toHaveLength(1);
    expect(g.drafts).toHaveLength(1);
    expect(g.submitted).toHaveLength(1);
    expect(g.graded).toHaveLength(1);
    expect(g.cancelled).toHaveLength(1);
  });
});

describe("schedule", () => {
  it("defaults to two hours before the deadline", () => {
    expect(defaultScheduleMs(iso(600), NOW)).toBe(NOW + 480 * 60000);
  });
  it("falls back to soon when two hours before is already past", () => {
    const d = defaultScheduleMs(iso(60), NOW);
    expect(d).toBeGreaterThan(NOW);
    expect(d).toBeLessThanOrEqual(NOW + 20 * 60000);
  });
  it("rejects past times and times at or after the deadline, naming the fix", () => {
    expect(validateSchedule(iso(-1), iso(600), NOW)).toMatch(/Pick a time later than now/);
    expect(validateSchedule(iso(600), iso(600), NOW)).toMatch(/Pick a time before it/);
    expect(validateSchedule(iso(601), iso(600), NOW)).toMatch(/deadline/);
    expect(validateSchedule("nope", iso(600), NOW)).toMatch(/Pick a date/);
  });
  it("accepts a time before the deadline", () => {
    expect(validateSchedule(iso(500), iso(600), NOW)).toBeNull();
    expect(validateSchedule(iso(500), null, NOW)).toBeNull();
  });
  it("labels reminder leads", () => {
    expect(reminderLabel(10)).toBe("10 minutes before");
    expect(reminderLabel(60)).toBe("1 hour before");
    expect(reminderLabel(0)).toBe("No reminder");
  });
});

describe("draft progress", () => {
  const base = { file_ids: ["a"], destination_id: "d", scheduled_for: iso(60), remind_minutes: 30 };
  it("finds the next missing step", () => {
    expect(nextDraftStep({ ...base, file_ids: [] })).toBe("files");
    expect(nextDraftStep({ ...base, destination_id: null })).toBe("destination");
    expect(nextDraftStep({ ...base, scheduled_for: null })).toBe("schedule");
    expect(nextDraftStep({ ...base, scheduled_for: null, remind_minutes: 0 })).toBe("review");
    expect(nextDraftStep(base)).toBe("review");
  });
  it("recognises hand in now", () => {
    expect(isHandInNow({ scheduled_for: null, remind_minutes: 0 })).toBe(true);
    expect(isHandInNow({ scheduled_for: iso(5), remind_minutes: 0 })).toBe(false);
  });
});

describe("validateDestination", () => {
  it("needs a label", () => {
    expect(validateDestination({ kind: "portal", label: " ", target: "https://moodle.example.edu" })?.field).toBe("label");
  });
  it("checks portal and drive links", () => {
    expect(validateDestination({ kind: "portal", label: "Moodle", target: "https://moodle.example.edu" })).toBeNull();
    expect(validateDestination({ kind: "portal", label: "Moodle", target: "moodle.example.edu" })?.field).toBe("target");
    expect(validateDestination({ kind: "drive", label: "Drive", target: "" })?.field).toBe("target");
    expect(validateDestination({ kind: "drive", label: "Drive", target: "javascript:alert(1)" })?.field).toBe("target");
  });
  it("checks email", () => {
    expect(validateDestination({ kind: "email", label: "Tutor", target: "arjun.rao@example.edu" })).toBeNull();
    expect(validateDestination({ kind: "email", label: "Tutor", target: "arjun@" })?.field).toBe("target");
  });
  it("wants instructions for in person", () => {
    expect(validateDestination({ kind: "in_person", label: "Office" })?.field).toBe("instructions");
    expect(validateDestination({ kind: "in_person", label: "Office", instructions: "Room B-204" })).toBeNull();
  });
});

describe("buildMailto", () => {
  it("encodes subject and body", () => {
    const m = buildMailto({ to: "a.b@x.edu", subject: "Essay & notes", body: "Hi,\nattached" });
    expect(m).toBe("mailto:a.b@x.edu?subject=Essay%20%26%20notes&body=Hi%2C%0Aattached");
  });
});

describe("buildIcs", () => {
  const ics = buildIcs({ uid: "abc", title: "Prototype review", startsAt: "2026-12-14T15:30:00.000Z", remindMinutes: 30, description: "Hand in, then confirm", now: NOW });
  it("has a start time in UTC and an alarm", () => {
    expect(ics).toContain("DTSTART:20261214T153000Z");
    expect(ics).toContain("TRIGGER:-PT30M");
    expect(ics).toContain("SUMMARY:Hand in: Prototype review");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("escapes commas and folds long lines", () => {
    const long = buildIcs({ uid: "x", title: "a, b", startsAt: iso(5), remindMinutes: 0, description: "x".repeat(200), now: NOW });
    expect(long).toContain("SUMMARY:Hand in: a\\, b");
    expect(long).not.toContain("VALARM");
    for (const line of long.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });
});

describe("countdownLabel", () => {
  it("formats remaining and overdue time", () => {
    expect(countdownLabel(iso(25 * 60 + 5), NOW)).toBe("1d 1h");
    expect(countdownLabel(iso(200), NOW)).toBe("3h 20m");
    expect(countdownLabel(iso(12), NOW)).toBe("12m");
    expect(countdownLabel(iso(-65), NOW)).toBe("overdue by 1h 5m");
  });
});
