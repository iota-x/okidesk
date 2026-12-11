import { describe, expect, it } from "vitest";
import { blocksToCanvas, canvasPlainText, clampZoom, edgePoint, extractMentions, mentionCandidates, sanitizeCanvas, snap, toCanvas, blocksToPlainText, convertBlock, isBlockEmpty, moveBlock, newBlock, normalizeEmail, sanitizeBlocks } from "./journals";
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

describe("blocksToCanvas", () => {
  const blocks: JournalBlock[] = [
    { id: "h", type: "heading", text: "Went well" },
    { id: "e", type: "text", text: "  " },
    { id: "t", type: "text", text: "Crit was useful." },
    { id: "c", type: "checklist", items: [{ id: "a", text: "Redo flow", done: true }] },
    { id: "i", type: "image", file_id: "f1", caption: "Sketch" },
  ];
  it("lays non-empty blocks out as notes in one column, skipping empty ones", () => {
    const c = blocksToCanvas(blocks, "Me");
    expect(c.version).toBe(2);
    expect(c.lines).toEqual([]);
    expect(c.items.map((i) => i.id)).toEqual(["h", "t", "c", "i"]);
    expect(new Set(c.items.map((i) => i.x)).size).toBe(1);
    for (let k = 1; k < c.items.length; k++) expect(c.items[k].y).toBeGreaterThanOrEqual(c.items[k - 1].y + c.items[k - 1].h);
    expect(c.items[2].text).toBe("[x] Redo flow");
    expect(c.items[3]).toMatchObject({ type: "file", file_id: "f1", file_name: "Sketch" });
    expect(c.items[0].author).toBe("Me");
  });
  it("is empty for no blocks", () => {
    expect(blocksToCanvas([])).toEqual({ version: 2, items: [], lines: [] });
  });
});

describe("canvasPlainText", () => {
  it("joins every item text and file name, skipping empties", () => {
    const text = canvasPlainText({
      version: 2,
      items: [
        { id: "a", type: "note", x: 0, y: 0, w: 1, h: 1, text: "Interview themes" },
        { id: "b", type: "shape", x: 0, y: 0, w: 1, h: 1 },
        { id: "c", type: "file", x: 0, y: 0, w: 1, h: 1, file_name: "brief.pdf", text: "Pinned brief" },
        { id: "d", type: "text", x: 0, y: 0, w: 1, h: 1, text: "  " },
      ],
      lines: [],
    });
    expect(text).toBe("Interview themes\nbrief.pdf - Pinned brief");
  });
});

describe("sanitizeCanvas / toCanvas", () => {
  it("drops bad items, duplicate ids and dangling lines; clamps numbers", () => {
    const c = sanitizeCanvas({
      version: 2,
      items: [
        { id: "a", type: "note", x: 1e9, y: 5, w: 10, h: 99999, text: "hi" },
        { id: "a", type: "note", x: 0, y: 0 },
        { id: "b", type: "shape", x: 0, y: 0 },
        { id: "z", type: "nope" },
        "junk",
      ],
      lines: [{ id: "l1", from: "a", to: "b" }, { id: "l2", from: "a", to: "ghost" }, { id: "l3", from: "a", to: "a" }],
    });
    expect(c.items.map((i) => i.id)).toEqual(["a", "b"]);
    expect(c.items[0].x).toBe(20000);
    expect(c.items[0].w).toBe(64);
    expect(c.items[0].h).toBe(2000);
    expect(c.items[1].shape).toBe("rect");
    expect(c.lines).toEqual([{ id: "l1", from: "a", to: "b" }]);
  });
  it("returns an empty canvas for junk and converts legacy arrays", () => {
    expect(toCanvas(null)).toEqual({ version: 2, items: [], lines: [] });
    expect(toCanvas([{ id: "t", type: "text", text: "old" }]).items[0]).toMatchObject({ id: "t", type: "note", text: "old" });
    expect(toCanvas({ version: 2, items: [{ id: "n", type: "note", x: 8, y: 8, w: 100, h: 60 }], lines: [] }).items).toHaveLength(1);
  });
});

describe("geometry helpers", () => {
  it("snaps to 8px and clamps zoom to 50-200%", () => {
    expect(snap(13)).toBe(16);
    expect(snap(11)).toBe(8);
    expect(clampZoom(0.1)).toBe(0.5);
    expect(clampZoom(5)).toBe(2);
    expect(clampZoom(1.234)).toBe(1.23);
  });
  it("finds the border point towards another item", () => {
    const a = { id: "a", type: "note" as const, x: 0, y: 0, w: 100, h: 100 };
    const b = { id: "b", type: "note" as const, x: 300, y: 0, w: 100, h: 100 };
    expect(edgePoint(a, b)).toEqual({ x: 100, y: 50 });
    expect(edgePoint(b, a)).toEqual({ x: 300, y: 50 });
  });
});

describe("chat mentions", () => {
  it("builds unique candidates without the current user", () => {
    expect(mentionCandidates(["Riya", " arjun ", "Me", "ARJUN", null, ""], "me")).toEqual(["Riya", "arjun"]);
  });
  it("finds whole-name @mentions only", () => {
    expect(extractMentions("@Arjun can you check?", ["Riya", "Arjun"])).toEqual(["Arjun"]);
    expect(extractMentions("hi @Arjunk", ["Arjun"])).toEqual([]);
    expect(extractMentions("@riya and @Arjun.", ["Riya", "Arjun"])).toEqual(["Riya", "Arjun"]);
  });
});
