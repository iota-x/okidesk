import { describe, expect, it } from "vitest";
import { cleanTitle, detectWithRegex, findDates, findTimes, guessKind } from "./detect";
import { parseIcs } from "./ics";

// Fixed "today" so the tests never depend on the real date: Friday 11 Dec 2026.
const ctx = { today: "2026-12-11", tz: "Asia/Kolkata", modules: [{ name: "UX Studio", code: "UX210" }, { name: "Design History", code: "DH201" }] };

describe("regex date detection", () => {
  it("finds the two items in the example message", () => {
    const items = detectWithRegex("Essay 2 due 18 December 2026 at 5pm. Lab test on Monday 21 Dec 10:00.", ctx);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ title: "Essay 2", date: "2026-12-18", time: "17:00", kind: "deadline" });
    expect(items[1]).toMatchObject({ title: "Lab test", date: "2026-12-21", time: "10:00", kind: "exam" });
    expect(items[0].confidence).toBeGreaterThanOrEqual(0.7);
    expect(items[1].confidence).toBeGreaterThanOrEqual(0.7);
  });

  it("reads dd/mm/yyyy day-first and flags it as ambiguous", () => {
    const [a] = detectWithRegex("Report due 03/12/2027", ctx);
    expect(a.date).toBe("2027-12-03");
    expect(a.confidence).toBeLessThan(0.8);
    const [b] = detectWithRegex("Report due 14/12/2026", ctx);
    expect(b.date).toBe("2026-12-14");
    expect(b.confidence).toBeGreaterThanOrEqual(0.7);
  });

  it("reads month-first and ordinal forms", () => {
    expect(detectWithRegex("Dec 14th, 2026: Portfolio submission", ctx)[0]).toMatchObject({ date: "2026-12-14", title: "Portfolio submission", kind: "deadline" });
    expect(detectWithRegex("Viva on 3rd of January 2027 at 9:30 am", ctx)[0]).toMatchObject({ date: "2027-01-03", time: "09:30", kind: "exam" });
    expect(detectWithRegex("Deadline: 2026-12-20", ctx)[0].date).toBe("2026-12-20");
  });

  it("guesses the year: this year, or next year when the date is long past", () => {
    expect(detectWithRegex("Quiz on 20 Dec", ctx)[0].date).toBe("2026-12-20");
    expect(detectWithRegex("Quiz on 5 Feb", ctx)[0].date).toBe("2027-02-05");
  });

  it("treats a weekday on its own as low confidence, and 'every' as weekly", () => {
    const [one] = detectWithRegex("Studio crit Monday 10am", ctx);
    expect(one).toMatchObject({ date: "2026-12-14", time: "10:00" });
    expect(one.confidence).toBeLessThan(0.7);
    const [rep] = detectWithRegex("Design History lecture every Tuesday 11:00-12:30", ctx);
    expect(rep).toMatchObject({ date: "2026-12-15", time: "11:00", end_time: "12:30", repeat: "weekly", kind: "class", module: "Design History" });
  });

  it("splits several dates in one sentence", () => {
    const items = detectWithRegex("Draft due 14 Dec, final due 28 Dec 2026.", ctx);
    expect(items.map((i) => [i.title, i.date])).toEqual([
      ["Draft", "2026-12-14"],
      ["Final", "2026-12-28"],
    ]);
  });

  it("matches modules by name or code and ignores text without dates", () => {
    const items = detectWithRegex("Welcome to the course.\nUX210: prototype review due 16 Dec 2026\nBring a laptop.", ctx);
    expect(items).toHaveLength(1);
    expect(items[0].module).toBe("UX Studio");
  });

  it("never invents: no dates means no items, and impossible dates are skipped", () => {
    expect(detectWithRegex("Please read chapter 3 before the next class. Good luck!", ctx)).toEqual([]);
    expect(detectWithRegex("Essay due 31 Feb 2026", ctx)).toEqual([]);
    expect(detectWithRegex("worth 5 may be dropped", ctx)).toEqual([]);
  });

  it("flags past dates as needing a check", () => {
    const [p] = detectWithRegex("Brief issued 3 September 2026", ctx);
    expect(p.date).toBe("2026-09-03");
    expect(p.confidence).toBeLessThan(0.7);
  });

  it("uses the line above as the title when the date line has none", () => {
    const [i] = detectWithRegex("Final exam\n14 Dec 2026, 10:00", ctx);
    expect(i.title).toBe("Final exam");
    expect(i.time).toBe("10:00");
  });
});

describe("helpers", () => {
  it("parses times", () => {
    expect(findTimes("at 5pm")[0].time).toBe("17:00");
    expect(findTimes("12am")[0].time).toBe("00:00");
    expect(findTimes("23:59")[0].time).toBe("23:59");
    expect(findTimes("14-16 Dec")).toEqual([]);
  });
  it("finds a weekday next to its date", () => {
    const [h] = findDates("Monday 21 Dec", "2026-12-11");
    expect(h).toMatchObject({ date: "2026-12-21", weekday: 1, mismatch: false, start: 0 });
    expect(findDates("Tuesday 21 Dec", "2026-12-11")[0].mismatch).toBe(true);
  });
  it("cleans titles and picks kinds", () => {
    expect(cleanTitle("The final exam is  ")).toBe("Final exam");
    expect(guessKind("Reading quiz").kind).toBe("exam");
    expect(guessKind("Submit the report").kind).toBe("deadline");
  });
});

const ics = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}\r\nEND:VCALENDAR\r\n`;

describe("ics parser", () => {
  it("parses a UTC event with location and escaped text", () => {
    const [e] = parseIcs(
      ics("BEGIN:VEVENT\r\nUID:abc-1\r\nDTSTART:20261214T043000Z\r\nDTEND:20261214T060000Z\r\nSUMMARY:Design\\, History lecture\r\nLOCATION:B-204\r\nEND:VEVENT"),
      { tz: "Asia/Kolkata" },
    );
    expect(e).toMatchObject({ uid: "abc-1", title: "Design, History lecture", location: "B-204", allDay: false, repeat: "none" });
    expect(e.startsAt).toBe("2026-12-14T04:30:00.000Z");
    expect(e.endsAt).toBe("2026-12-14T06:00:00.000Z");
  });

  it("reads TZID and floating times in the right zone", () => {
    const [a, b] = parseIcs(
      ics("BEGIN:VEVENT\r\nUID:a\r\nDTSTART;TZID=Asia/Kolkata:20261214T100000\r\nSUMMARY:A\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:b\r\nDTSTART:20261214T100000\r\nSUMMARY:B\r\nEND:VEVENT"),
      { tz: "Asia/Kolkata" },
    );
    expect(a.startsAt).toBe("2026-12-14T04:30:00.000Z");
    expect(b.startsAt).toBe("2026-12-14T04:30:00.000Z");
    const [c] = parseIcs(ics("BEGIN:VEVENT\r\nUID:c\r\nDTSTART;TZID=America/New_York:20261214T100000\r\nSUMMARY:C\r\nEND:VEVENT"), { tz: "Asia/Kolkata" });
    expect(c.startsAt).toBe("2026-12-14T15:00:00.000Z");
  });

  it("handles all-day events and unfolds long lines", () => {
    const [e] = parseIcs(
      ics("BEGIN:VEVENT\r\nUID:d\r\nDTSTART;VALUE=DATE:20261225\r\nDTEND;VALUE=DATE:20261226\r\nSUMMARY:Holiday for the whole\r\n  campus\r\nEND:VEVENT"),
      { tz: "Asia/Kolkata" },
    );
    expect(e.allDay).toBe(true);
    expect(e.endsAt).toBeNull();
    expect(e.title).toBe("Holiday for the whole campus");
  });

  it("turns RRULE weekly with UNTIL into a weekly repeat", () => {
    const [e] = parseIcs(
      ics("BEGIN:VEVENT\r\nUID:r\r\nDTSTART;TZID=Asia/Kolkata:20261214T100000\r\nDTEND;TZID=Asia/Kolkata:20261214T113000\r\nRRULE:FREQ=WEEKLY;UNTIL=20270301T000000Z;BYDAY=MO\r\nSUMMARY:Lecture\r\nEND:VEVENT"),
      { tz: "Asia/Kolkata" },
    );
    expect(e.repeat).toBe("weekly");
    expect(e.repeatUntil).toBe("2027-03-01");
  });

  it("expands BYDAY with several days, and marks unsupported repeats", () => {
    const list = parseIcs(
      ics("BEGIN:VEVENT\r\nUID:m\r\nDTSTART;TZID=Asia/Kolkata:20261214T100000\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE\r\nSUMMARY:Lab\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:n\r\nDTSTART:20261214T100000Z\r\nRRULE:FREQ=MONTHLY\r\nSUMMARY:Monthly\r\nEND:VEVENT"),
      { tz: "Asia/Kolkata" },
    );
    expect(list).toHaveLength(3);
    expect(list[0].uid).toBe("m#MO");
    expect(list[1].uid).toBe("m#WE");
    expect(list[1].startsAt).toBe("2026-12-16T04:30:00.000Z");
    expect(list[2]).toMatchObject({ repeat: "none", unsupportedRepeat: true });
  });

  it("skips cancelled events, single-occurrence overrides and alarms", () => {
    const list = parseIcs(
      ics(
        "BEGIN:VEVENT\r\nUID:x\r\nSTATUS:CANCELLED\r\nDTSTART:20261214T040000Z\r\nSUMMARY:X\r\nEND:VEVENT\r\n" +
          "BEGIN:VEVENT\r\nUID:y\r\nRECURRENCE-ID:20261221T040000Z\r\nDTSTART:20261221T050000Z\r\nSUMMARY:Y\r\nEND:VEVENT\r\n" +
          "BEGIN:VEVENT\r\nUID:z\r\nDTSTART:20261214T040000Z\r\nSUMMARY:Z\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nSUMMARY:alarm text\r\nEND:VALARM\r\nEND:VEVENT",
      ),
    );
    expect(list.map((e) => e.title)).toEqual(["Z"]);
  });
});
