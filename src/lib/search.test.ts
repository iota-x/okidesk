import { describe, expect, it } from "vitest";
import { cleanQuery, snippet, splitMatches } from "./search";

describe("search helpers", () => {
  it("strips characters that break filters", () => {
    expect(cleanQuery('  a%b_c,(d)"e*  ')).toBe("a b c d e");
    expect(cleanQuery(undefined)).toBe("");
  });
  it("splits text around case-insensitive matches", () => {
    expect(splitMatches("Studio brief for studio", "studio")).toEqual([
      { text: "Studio", hit: true },
      { text: " brief for ", hit: false },
      { text: "studio", hit: true },
    ]);
    expect(splitMatches("nothing", "xyz")).toEqual([{ text: "nothing", hit: false }]);
  });
  it("cuts a snippet around the first match", () => {
    const s = snippet("a".repeat(200) + " rubric " + "b".repeat(200), "rubric", 10);
    expect(s).toContain("rubric");
    expect(s!.length).toBeLessThan(60);
    expect(snippet("nothing here", "rubric")).toBeNull();
  });
});
