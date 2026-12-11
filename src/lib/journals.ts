// Block helpers for journals. Pure functions, usable on server and client.
import type { CanvasItem, CanvasLine, JournalBlock, JournalCanvas } from "@/lib/types";

export type EditableBlockType = "text" | "heading" | "checklist" | "quote";

export const BLOCK_TYPES: { type: EditableBlockType; label: string; hint: string }[] = [
  { type: "text", label: "Text", hint: "Plain paragraph" },
  { type: "heading", label: "Heading", hint: "Section title" },
  { type: "checklist", label: "Checklist", hint: "Things to tick off" },
  { type: "quote", label: "Quote", hint: "A line worth keeping" },
];

export const MOODS = ["Great", "Good", "Okay", "Tired", "Stressed"] as const;

export const MAX_BLOCKS = 300;
export const MAX_TEXT = 20000;
export const MAX_ITEMS = 100;

export function uid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID().slice(0, 12);
  return Math.random().toString(36).slice(2, 14);
}

/** A new empty block of the given type. */
export function newBlock(type: EditableBlockType = "text"): JournalBlock {
  const id = uid();
  switch (type) {
    case "heading":
      return { id, type: "heading", text: "" };
    case "quote":
      return { id, type: "quote", text: "" };
    case "checklist":
      return { id, type: "checklist", items: [{ id: uid(), text: "", done: false }] };
    default:
      return { id, type: "text", text: "" };
  }
}

/** Turn an existing block into another type, keeping its id and as much text as possible. */
export function convertBlock(block: JournalBlock, type: EditableBlockType): JournalBlock {
  if (block.type === type) return block;
  const text =
    block.type === "checklist" ? block.items.map((i) => i.text).filter(Boolean).join("\n") : block.type === "image" ? (block.caption ?? "") : block.text;
  if (type === "checklist") {
    const lines = text.split("\n").filter((l) => l.trim());
    return { id: block.id, type, items: (lines.length ? lines : [""]).map((t) => ({ id: uid(), text: t, done: false })) };
  }
  return { id: block.id, type, text };
}

export function isBlockEmpty(block: JournalBlock): boolean {
  switch (block.type) {
    case "checklist":
      return block.items.every((i) => !i.text.trim());
    case "image":
      return false;
    default:
      return !block.text.trim();
  }
}

/** Move the block at index by dir (-1 up, +1 down). Returns the same array if it can't move. */
export function moveBlock<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = list.slice();
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Concatenated text of all blocks, for search and the AI. One line per block/item. */
export function blocksToPlainText(blocks: JournalBlock[]): string {
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type === "checklist") {
      for (const i of b.items) if (i.text.trim()) lines.push(`${i.done ? "[x]" : "[ ]"} ${i.text.trim()}`);
    } else if (b.type === "image") {
      if (b.caption?.trim()) lines.push(b.caption.trim());
    } else if (b.text.trim()) {
      lines.push(b.type === "quote" ? `"${b.text.trim()}"` : b.text.trim());
    }
  }
  return lines.join("\n");
}

const clip = (s: unknown, n: number) => (typeof s === "string" ? s.slice(0, n) : "");
const cleanId = (s: unknown) => (typeof s === "string" && /^[\w-]{1,64}$/.test(s) ? s : uid());

/** Validate untrusted block JSON from the client. Drops anything malformed. */
export function sanitizeBlocks(input: unknown): JournalBlock[] {
  if (!Array.isArray(input)) return [];
  const out: JournalBlock[] = [];
  for (const raw of input.slice(0, MAX_BLOCKS)) {
    if (!raw || typeof raw !== "object") continue;
    const b = raw as Record<string, unknown>;
    const id = cleanId(b.id);
    if (b.type === "text" || b.type === "heading" || b.type === "quote") {
      out.push({ id, type: b.type, text: clip(b.text, MAX_TEXT) });
    } else if (b.type === "checklist" && Array.isArray(b.items)) {
      const items = b.items.slice(0, MAX_ITEMS).flatMap((it) => {
        if (!it || typeof it !== "object") return [];
        const i = it as Record<string, unknown>;
        return [{ id: cleanId(i.id), text: clip(i.text, 500), done: i.done === true }];
      });
      out.push({ id, type: "checklist", items });
    } else if (b.type === "image" && typeof b.file_id === "string") {
      out.push({ id, type: "image", file_id: b.file_id.slice(0, 64), caption: typeof b.caption === "string" ? clip(b.caption, 500) : undefined });
    }
  }
  return out;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function normalizeEmail(s: string): string | null {
  const e = s.trim().toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? e : null;
}

/* ------------------------------------------------------------------ canvas (Figma 08) */

export const MAX_CANVAS_ITEMS = 400;
export const MAX_CANVAS_LINES = 800;
export const GRID = 8;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
export const COORD_LIMIT = 20000;
export const NOTE_SIZE = { w: 192, h: 104 };
export const TEXT_SIZE = { w: 232, h: 48 };
export const SHAPE_SIZE = { w: 160, h: 112 };
export const FILE_SIZE = { w: 248, h: 72 };
export const MIN_SIZE = { w: 64, h: 40 };

export const emptyCanvas = (): JournalCanvas => ({ version: 2, items: [], lines: [] });

export const snap = (n: number, step = GRID) => Math.round(n / step) * step;
export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

const num = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

/** Text of one old block as plain lines (used when converting legacy content). */
function blockText(b: JournalBlock): string {
  if (b.type === "checklist") return b.items.filter((i) => i.text.trim()).map((i) => `${i.done ? "[x]" : "[ ]"} ${i.text.trim()}`).join("\n");
  if (b.type === "image") return b.caption?.trim() ?? "";
  return b.type === "quote" && b.text.trim() ? `"${b.text.trim()}"` : b.text.trim();
}

/** Lay legacy blocks out as notes in one column. Empty blocks are skipped. */
export function blocksToCanvas(blocks: JournalBlock[], author?: string): JournalCanvas {
  const items: CanvasItem[] = [];
  let y = 48;
  for (const b of blocks) {
    if (b.type === "image") {
      items.push({ id: b.id, type: "file", x: 48, y, w: FILE_SIZE.w, h: FILE_SIZE.h, file_id: b.file_id, file_name: b.caption?.trim() || "Image", text: "Pinned file", author });
      y += FILE_SIZE.h + 24;
      continue;
    }
    const text = blockText(b);
    if (!text) continue;
    const lines = text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 28)), 0);
    const h = Math.min(480, Math.max(NOTE_SIZE.h, snap(lines * 20 + 48, GRID)));
    items.push({ id: b.id, type: "note", x: 48, y, w: 240, h, text, author, color: b.type === "heading" ? "accent" : "tint" });
    y += h + 40;
  }
  return { version: 2, items, lines: [] };
}

/** All item texts, one per line, for search and the AI. */
export function canvasPlainText(c: JournalCanvas): string {
  return c.items
    .map((i) => (i.type === "file" ? [i.file_name, i.text].filter(Boolean).join(" - ") : (i.text ?? "")).trim())
    .filter(Boolean)
    .join("\n");
}

/** Validate untrusted canvas JSON from the client. Drops malformed items and lines that point nowhere. */
export function sanitizeCanvas(input: unknown): JournalCanvas {
  if (!input || typeof input !== "object" || Array.isArray(input)) return emptyCanvas();
  const raw = input as { items?: unknown; lines?: unknown };
  const items: CanvasItem[] = [];
  const ids = new Set<string>();
  for (const r of Array.isArray(raw.items) ? raw.items.slice(0, MAX_CANVAS_ITEMS) : []) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (o.type !== "note" && o.type !== "text" && o.type !== "shape" && o.type !== "file") continue;
    const id = cleanId(o.id);
    if (ids.has(id)) continue;
    ids.add(id);
    const base = o.type === "note" ? NOTE_SIZE : o.type === "text" ? TEXT_SIZE : o.type === "shape" ? SHAPE_SIZE : FILE_SIZE;
    const it: CanvasItem = {
      id,
      type: o.type,
      x: num(o.x, -COORD_LIMIT, COORD_LIMIT, 0),
      y: num(o.y, -COORD_LIMIT, COORD_LIMIT, 0),
      w: num(o.w, MIN_SIZE.w, 2000, base.w),
      h: num(o.h, MIN_SIZE.h, 2000, base.h),
    };
    if (typeof o.text === "string") it.text = o.text.slice(0, 2000);
    if (o.shape === "rect" || o.shape === "ellipse") it.shape = o.shape;
    if (o.type === "shape" && !it.shape) it.shape = "rect";
    if (typeof o.file_id === "string") it.file_id = o.file_id.slice(0, 64);
    if (typeof o.file_name === "string") it.file_name = o.file_name.slice(0, 200);
    if (typeof o.author === "string") it.author = o.author.slice(0, 60);
    if (o.color === "tint" || o.color === "accent" || o.color === "plain") it.color = o.color;
    items.push(it);
  }
  const lines: CanvasLine[] = [];
  const seen = new Set<string>();
  for (const r of Array.isArray(raw.lines) ? raw.lines.slice(0, MAX_CANVAS_LINES) : []) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.from !== "string" || typeof o.to !== "string" || o.from === o.to || !ids.has(o.from) || !ids.has(o.to)) continue;
    const id = cleanId(o.id);
    if (seen.has(id)) continue;
    seen.add(id);
    lines.push({ id, from: o.from, to: o.to });
  }
  return { version: 2, items, lines };
}

/** Whatever is stored in oki_journals.content -> a canvas (legacy block arrays are converted). */
export function toCanvas(content: unknown, author?: string): JournalCanvas {
  if (Array.isArray(content)) return blocksToCanvas(sanitizeBlocks(content), author);
  return sanitizeCanvas(content);
}

/** Point where a line from the centre of `a` towards `b` leaves the border of `a`. */
export function edgePoint(a: CanvasItem, b: CanvasItem): { x: number; y: number } {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const dx = b.x + b.w / 2 - ax;
  const dy = b.y + b.h / 2 - ay;
  if (dx === 0 && dy === 0) return { x: ax, y: ay };
  const sx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy);
  const t = Math.min(sx, sy);
  return { x: ax + dx * t, y: ay + dy * t };
}

/** Names that can be @mentioned: owner first, then collaborators, no duplicates, never the current user. */
export function mentionCandidates(names: (string | null | undefined)[], me: string): string[] {
  const out: string[] = [];
  const seen = new Set([me.trim().toLowerCase()]);
  for (const n of names) {
    const v = (n ?? "").trim();
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    out.push(v);
  }
  return out;
}

/** Display name for an invited email: the part before the @. */
export const emailName = (email: string) => email.split("@")[0] ?? email;

/** Which candidate names are @mentioned in a message body. */
export function extractMentions(body: string, candidates: string[]): string[] {
  const lower = body.toLowerCase();
  return candidates.filter((n) => {
    const at = `@${n.toLowerCase()}`;
    let i = lower.indexOf(at);
    while (i >= 0) {
      const next = lower[i + at.length];
      if (!next || !/[\p{L}\p{N}_]/u.test(next)) return true;
      i = lower.indexOf(at, i + 1);
    }
    return false;
  });
}
