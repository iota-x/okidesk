import { describe, expect, it } from "vitest";
import { addDays, buildItems, expandEvent, groupByDay, monthGrid, parseMonth, shiftMonth, sortDeadlines, weekdayMon0 } from "./calendar";
import { localToISO } from "./format";
import type { CalEvent, Deadline } from "./types";

const TZ = "Asia/Kolkata";
const ev = (o: Partial<CalEvent>): CalEvent => ({
  id: "e1", user_id: "u", module_id: "m1", title: "Lecture", kind: "class",
  starts_at: localToISO("2026-11-02", "10:00", TZ), ends_at: localToISO("2026-11-02", "11:30", TZ),
  all_day: false, location: "B-204", repeat: "none", repeat_until: null, notes: null, source: "manual", external_id: null, created_at: "", ...o,
});
const dl = (o: Partial<Deadline>): Deadline => ({
  id: "d1", user_id: "u", module_id: "m1", title: "Essay", due_at: localToISO("2026-11-20", "23:00", TZ),
  status: "todo", weight: null, notes: null, source: "manual", created_at: "", updated_at: "", ...o,
});

describe("date arithmetic", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-11-28", 5)).toBe("2026-12-03");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("numbers weekdays from Monday", () => {
    expect(weekdayMon0("2026-11-02")).toBe(0); // Monday
    expect(weekdayMon0("2026-11-08")).toBe(6); // Sunday
  });
});

describe("expandEvent", () => {
  it("returns a one-off event only inside the range", () => {
    expect(expandEvent(ev({}), "2026-11-01", "2026-11-30", TZ)).toHaveLength(1);
    expect(expandEvent(ev({}), "2026-11-03", "2026-11-30", TZ)).toHaveLength(0);
  });
  it("repeats weekly on the same weekday and wall-clock time", () => {
    const out = expandEvent(ev({ repeat: "weekly" }), "2026-11-01", "2026-11-30", TZ);
    expect(out.map((o) => o.day)).toEqual(["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(out[3].startsAt).toBe(localToISO("2026-11-23", "10:00", TZ));
    expect(new Date(out[3].endsAt!).getTime() - new Date(out[3].startsAt).getTime()).toBe(90 * 60000);
  });
  it("starts expanding from the first occurrence inside the range", () => {
    const out = expandEvent(ev({ repeat: "weekly" }), "2026-12-01", "2026-12-14", TZ);
    expect(out.map((o) => o.day)).toEqual(["2026-12-07", "2026-12-14"]);
  });
  it("stops at repeat_until, inclusive", () => {
    const out = expandEvent(ev({ repeat: "weekly", repeat_until: "2026-11-16" }), "2026-11-01", "2026-12-31", TZ);
    expect(out.map((o) => o.day)).toEqual(["2026-11-02", "2026-11-09", "2026-11-16"]);
  });
  it("keeps the local time across a daylight saving change", () => {
    const ny = "America/New_York";
    const start = localToISO("2026-10-28", "09:00", ny);
    const out = expandEvent(ev({ repeat: "weekly", starts_at: start, ends_at: null }), "2026-10-28", "2026-11-11", ny);
    expect(out.map((o) => o.day)).toEqual(["2026-10-28", "2026-11-04", "2026-11-11"]);
    expect(out[1].startsAt).toBe(localToISO("2026-11-04", "09:00", ny));
    expect(out[1].endsAt).toBeNull();
  });
});

describe("buildItems and groupByDay", () => {
  it("merges deadlines with expanded classes, sorted by time", () => {
    const items = buildItems({
      events: [ev({ repeat: "weekly" })],
      deadlines: [dl({}), dl({ id: "d2", title: "Out of range", due_at: localToISO("2026-12-25", "10:00", TZ) })],
      fromKey: "2026-11-16", toKey: "2026-11-22", tz: TZ,
    });
    expect(items.map((i) => [i.kind, i.day])).toEqual([["class", "2026-11-16"], ["deadline", "2026-11-20"]]);
    expect(items[1].href).toBe("/briefs/d1");
    expect(items[0].href).toBe("/calendar/events/e1");
  });
  it("groups by day in order", () => {
    const g = groupByDay([{ day: "2026-11-03", n: 1 }, { day: "2026-11-02", n: 2 }, { day: "2026-11-03", n: 3 }]);
    expect(g.map((x) => [x.day, x.items.length])).toEqual([["2026-11-02", 1], ["2026-11-03", 2]]);
  });
});

describe("sortDeadlines", () => {
  it("puts overdue and soonest first and done work last", () => {
    const sorted = sortDeadlines([
      dl({ id: "a", due_at: "2026-11-10T00:00:00Z", status: "done" }),
      dl({ id: "b", due_at: "2026-11-30T00:00:00Z" }),
      dl({ id: "c", due_at: "2026-11-05T00:00:00Z", status: "doing" }),
    ]);
    expect(sorted.map((d) => d.id)).toEqual(["c", "b", "a"]);
  });
});

describe("month grid", () => {
  it("starts on Monday and covers the whole month", () => {
    const weeks = monthGrid(2026, 10); // November 2026
    expect(weeks).toHaveLength(6);
    expect(weeks[0][0].day).toBe("2026-10-26");
    expect(weeks[0][6]).toEqual({ day: "2026-11-01", inMonth: true });
    expect(weeks[5][0]).toEqual({ day: "2026-11-30", inMonth: true });
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it("uses five weeks when the month fits", () => {
    expect(monthGrid(2026, 11)).toHaveLength(5); // December 2026
  });
  it("parses and shifts month params", () => {
    expect(parseMonth("2026-02", "2026-11-05")).toEqual({ year: 2026, month0: 1 });
    expect(parseMonth("junk", "2026-11-05")).toEqual({ year: 2026, month0: 10 });
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month0: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month0: 11 });
  });
});
