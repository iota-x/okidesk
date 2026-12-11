import { describe, expect, it } from "vitest";
import { normalizeSettings } from "./settings";

describe("normalizeSettings", () => {
  it("fills defaults for an empty or old row", () => {
    const s = normalizeSettings({});
    expect(s).toMatchObject({ use_calendar: true, use_submissions: true, use_files: true, use_shared_journals: true, use_private_journals: false, save_history: true });
  });
  it("reads the old use_journals key as private journals", () => {
    expect(normalizeSettings({ use_journals: true }).use_private_journals).toBe(true);
    expect(normalizeSettings({ use_journals: true, use_private_journals: false }).use_private_journals).toBe(false);
  });
  it("keeps explicit values and ignores junk", () => {
    const s = normalizeSettings({ use_calendar: false, save_history: false, tone: "nope", length: "detailed" });
    expect(s.use_calendar).toBe(false);
    expect(s.save_history).toBe(false);
    expect(s.tone).toBe("friendly");
    expect(s.length).toBe("detailed");
    expect(normalizeSettings(null).use_files).toBe(true);
  });
});
