// Pure text helpers for search tools.

// Filler words are never useful search terms. Weak words ("notes", "file") are
// dropped only when something more specific is left.
const FILLER = new Set(["the", "and", "for", "with", "about", "from", "into", "that", "this", "what", "when", "where", "which", "find", "show", "give", "any", "all", "have", "has", "are", "was", "were", "can", "you", "your", "mine", "my", "me", "of", "in", "on", "to", "is", "it", "a", "an"]);
const WEAK = new Set(["notes", "note", "file", "files"]);

/**
 * Search words from a free-text query. Keeps letters/digits/hyphen only, so the
 * result is safe to place inside a PostgREST or() filter. Weak words are kept only
 * when nothing else is left ("find my notes" -> ["notes"]).
 */
export function keywords(query: string, max = 5): string[] {
  const words = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length >= 2);
  const real = words.filter((w) => !FILLER.has(w));
  const strong = real.filter((w) => !WEAK.has(w));
  const pick = strong.length ? strong : real.length ? real : words;
  return Array.from(new Set(pick)).slice(0, max);
}

/** PostgREST or() filter matching any keyword in any of the columns. */
export function orIlike(columns: string[], words: string[]): string {
  return words.flatMap((w) => columns.map((c) => `${c}.ilike.%${w}%`)).join(",");
}

/** A short excerpt around the first keyword hit (or the start of the text). */
export function snippet(text: string | null | undefined, words: string[], width = 220): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const lower = t.toLowerCase();
  let at = -1;
  for (const w of words) {
    const i = lower.indexOf(w.toLowerCase());
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  const start = Math.max(0, (at < 0 ? 0 : at) - Math.floor(width / 4));
  const end = Math.min(t.length, start + width);
  return (start > 0 ? "..." : "") + t.slice(start, end) + (end < t.length ? "..." : "");
}

/** How many keywords appear in the haystack (used to rank briefs in memory). */
export function score(haystack: string, words: string[]): number {
  const h = haystack.toLowerCase();
  return words.reduce((n, w) => n + (h.includes(w) ? 1 : 0), 0);
}
