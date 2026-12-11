import { describe, expect, it } from "vitest";
import { blocksToPlainText, convertBlock, isBlockEmpty, moveBlock, newBlock, normalizeEmail, sanitizeBlocks } from "./journals";
import type { JournalBlock } from "./types";

describe("newBlock", () => {
  it("creates empty blocks of each type with unique ids", () => {
    const a = newBlock("text");
    const b = newBlock("text");
    expect(a.id).not.toBe(b.id);
    expect(newBlock("heading")).toMatchObject({ type: "heading", text: "" });
    expect(newBlock("quote")).toMatchObject({ type: "quote", text: "" });
    const c = newBlock("checklist");
    expect(c.type === "checklist" && c.items).toHaveLength(1);
  });
});

describe("blocksToPlainText", () => {
  it("joins text, headings, quotes and checklist items", () => {
    const blocks: JournalBlock[] = [
      { id: "1", type: "heading", text: "Went well" },
      { id: "2", type: "text", text: "Crit was useful." },
      { id: "3", type: "quote", text: "Less is more" },
      { id: "4", type: "checklist", items: [{ id: "a", text: "Redo flow", done: true }, { id: "b", text: "Book test", done: false }, { id: "c", text: " ", done: false }] },
    ];
    expect(blocksToPlainText(blocks)).toBe('Went well\nCrit was useful.\n"Less is more"\n[x] Redo flow\n[ ] Book test');
  });
  it("is empty for no blocks", () => {
    expect(blocksToPlainText([])).toBe("");
  });
});

describe("moveBlock", () => {
  it("swaps neighbours and ignores moves past the ends", () => {
    expect(moveBlock([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(moveBlock([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    const l = [1, 2, 3];
    expect(moveBlock(l, 0, -1)).toBe(l);
    expect(moveBlock(l, 2, 1)).toBe(l);
  });
});

describe("convertBlock", () => {
  it("keeps id and text when changing type", () => {
    const t: JournalBlock = { id: "x", type: "text", text: "hello" };
    expect(convertBlock(t, "heading")).toEqual({ id: "x", type: "heading", text: "hello" });
    const c = convertBlock(t, "checklist");
    expect(c.type === "checklist" && c.items[0].text).toBe("hello");
  });
});

describe("isBlockEmpty", () => {
  it("detects blank text and blank checklists", () => {
    expect(isBlockEmpty({ id: "1", type: "text", text: "  " })).toBe(true);
    expect(isBlockEmpty({ id: "1", type: "text", text: "a" })).toBe(false);
    expect(isBlockEmpty(newBlock("checklist"))).toBe(true);
  });
});

describe("sanitizeBlocks", () => {
  it("drops malformed blocks, clips text and keeps valid ones", () => {
    const out = sanitizeBlocks([
      { id: "a", type: "text", text: "ok" },
      { id: "b", type: "nope" },
      null,
      { id: "c", type: "checklist", items: [{ id: "i", text: "t", done: true }, 5] },
      { id: "d", type: "text", text: "x".repeat(30000) },
    ]);
    expect(out).toHaveLength(3);
    expect(out[2].type === "text" && out[2].text.length).toBe(20000);
    expect(sanitizeBlocks("nope")).toEqual([]);
  });
});

describe("normalizeEmail", () => {
  it("lowercases and validates", () => {
    expect(normalizeEmail("  Test.Friend@Okidesk.dev ")).toBe("test.friend@okidesk.dev");
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail("a b@c.d")).toBeNull();
  });
});
