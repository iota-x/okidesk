import { describe, expect, it } from "vitest";
import { eventWindow, isDayKey, resolveRange, sanitizeStepDate } from "./dates";
import { isRateLimited, RATE_LIMIT, windowStart } from "./rate-limit";
import { keywords, orIlike, score, snippet } from "./search";
import { dedupeSources, groupSources, pickUsedSources } from "./sources";
import { splitContent, withProposals, type Proposal } from "./proposals";
import { systemPrompt } from "./prompt";

const IST = "Asia/Kolkata";
// Friday 11 Dec 2026, 10:00 IST
const now = new Date("2026-12-11T04:30:00Z");

describe("resolveRange", () => {
  it("this_week runs from local midnight today to the end of Sunday", () => {
    const r = resolveRange("this_week", now, IST);
    expect(r.fromISO).toBe("2026-12-10T18:30:00.000Z"); // Fri 00:00 IST
    expect(r.toISO).toBe("2026-12-13T18:30:00.000Z"); // Mon 00:00 IST
  });
  it("next_7_days covers today plus six days", () => {
    expect(resolveRange("next_7_days", now, IST).toISO).toBe("2026-12-17T18:30:00.000Z");
  });
  it("overdue has no lower bound and ends now", () => {
    const r = resolveRange("overdue", now, IST);
    expect(r.fromISO).toBeNull();
    expect(r.toISO).toBe(now.toISOString());
    expect(r.overdueOnly).toBe(true);
  });
  it("all is unbounded", () => {
    expect(resolveRange("all", now, IST)).toMatchObject({ fromISO: null, toISO: null });
  });
  it("uses the student's day, not UTC, near midnight", () => {
    const late = new Date("2026-12-11T20:00:00Z"); // Sat 01:30 IST
    expect(resolveRange("next_7_days", late, IST).fromISO).toBe("2026-12-11T18:30:00.000Z");
  });
});

describe("eventWindow", () => {
  it("defaults to a week from today", () => expect(eventWindow(undefined, undefined, "2026-12-11")).toEqual({ from: "2026-12-11", to: "2026-12-18" }));
  it("swaps reversed dates and ignores junk", () => {
    expect(eventWindow("2026-12-20", "2026-12-15", "2026-12-11")).toEqual({ from: "2026-12-15", to: "2026-12-20" });
    expect(eventWindow("tomorrow", undefined, "2026-12-11").from).toBe("2026-12-11");
  });
  it("caps the window at 62 days", () => expect(eventWindow("2026-01-01", "2027-12-31", "2026-12-11").to).toBe("2026-03-04"));
  it("validates day keys", () => {
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-12-11")).toBe(true);
  });
});

describe("sanitizeStepDate", () => {
  it("drops dates outside today..deadline", () => {
    expect(sanitizeStepDate("2026-12-12", "2026-12-11", "2026-12-15")).toBe("2026-12-12");
    expect(sanitizeStepDate("2026-12-10", "2026-12-11", "2026-12-15")).toBeNull();
    expect(sanitizeStepDate("2026-12-16", "2026-12-11", "2026-12-15")).toBeNull();
    expect(sanitizeStepDate("soon", "2026-12-11", "2026-12-15")).toBeNull();
    expect(sanitizeStepDate("2026-12-20", "2026-12-11", null)).toBe("2026-12-20");
  });
});

describe("rate limit", () => {
  it("allows 29, blocks at 30", () => {
    expect(isRateLimited(RATE_LIMIT.max - 1)).toBe(false);
    expect(isRateLimited(RATE_LIMIT.max)).toBe(true);
  });
  it("window is 10 minutes", () => expect(windowStart(now).toISOString()).toBe("2026-12-11T04:20:00.000Z"));
});

describe("search helpers", () => {
  it("keywords drops stop words and unsafe characters", () => {
    expect(keywords("Find my sampling notes")).toEqual(["sampling"]);
    expect(keywords("essay),or(id.eq.1")).toEqual(["essay", "or", "id", "eq"]);
    expect(keywords("find my notes")).toEqual(["notes"]);
  });
  it("orIlike builds one clause per word and column", () => {
    expect(orIlike(["name", "text_content"], ["a1", "b2"])).toBe("name.ilike.%a1%,text_content.ilike.%a1%,name.ilike.%b2%,text_content.ilike.%b2%");
  });
  it("snippet centres on the first hit", () => {
    const s = snippet("x ".repeat(200) + "sampling is how you choose people " + "y ".repeat(200), ["sampling"], 80);
    expect(s).toContain("sampling");
    expect(s.length).toBeLessThan(100);
  });
  it("score counts matching words", () => expect(score("Essay brief: Modernism", ["essay", "modernism", "xyz"])).toBe(2));
});

describe("sources", () => {
  const c = [
    { type: "deadline" as const, id: "1", title: "Essay draft" },
    { type: "deadline" as const, id: "2", title: "Prototype review" },
    { type: "brief" as const, id: "3", title: "Essay brief: Modernism and the everyday object" },
    { type: "deadline" as const, id: "1", title: "Essay draft" },
  ];
  it("keeps only rows whose title the answer used, deduped", () => {
    const used = pickUsedSources(c, "Two items: Essay draft (Wed) and the essay brief: modernism and the everyday object.");
    expect(used.map((s) => s.id)).toEqual(["1", "3"]);
  });
  it("returns nothing when the answer names nothing", () => expect(pickUsedSources(c, "Nothing is due this week.")).toEqual([]));
  it("dedupes and groups", () => {
    expect(dedupeSources(c)).toHaveLength(3);
    expect(groupSources(c).map((g) => g.label)).toEqual(["Deadlines", "Files"]);
  });
});

describe("proposals", () => {
  const p: Proposal = { kind: "create_deadline", label: "Create deadline: Poster", title: "Poster", due_date: "2026-12-20", time: null, module_id: null };
  it("round-trips and strips the trailer from display text", () => {
    const stored = withProposals("Shall I add it?", [p]);
    const { text, proposals } = splitContent(stored);
    expect(text).toBe("Shall I add it?");
    expect(proposals).toEqual([p]);
  });
  it("ignores a corrupt trailer", () => expect(splitContent("Hi\n\n<oki-actions>{oops</oki-actions>")).toEqual({ text: "Hi", proposals: [] }));
  it("rejects malformed proposals", () => expect(splitContent('Hi\n\n<oki-actions>[{"kind":"create_deadline","title":"x"}]</oki-actions>').proposals).toEqual([]));
});

describe("systemPrompt", () => {
  const base = { name: "Sam", tz: IST, now, mode: "chat" as const, settings: { tone: "direct" as const, length: "short" as const, use_files: true, use_journals: false, companion: false } };
  it("includes the student's date and time zone", () => {
    const s = systemPrompt({ ...base, toolNames: ["search_files"] });
    expect(s).toContain("2026-12-11");
    expect(s).toContain("Asia/Kolkata");
  });
  it("tells the model when journals or files are switched off", () => {
    const s = systemPrompt({ ...base, toolNames: [] });
    expect(s).toContain("switched off AI access to their files");
    expect(s).toContain("not allowed AI access to their journals");
  });
});
