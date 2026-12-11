// Block helpers for journals. Pure functions, usable on server and client.
import type { JournalBlock } from "@/lib/types";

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
