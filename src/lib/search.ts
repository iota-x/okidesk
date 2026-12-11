// Pure helpers for /search: query cleaning, snippets and match splitting. Tested in search.test.ts.

/** Characters that would break a PostgREST filter or act as ilike wildcards are dropped. */
export function cleanQuery(raw: string | undefined | null) {
  return (raw ?? "").replace(/[%_\\,()"*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Split text into parts, marking the ones that match the query (case-insensitive). */
export function splitMatches(text: string, q: string): { text: string; hit: boolean }[] {
  if (!q) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const out: { text: string; hit: boolean }[] = [];
  let i = 0;
  while (i < text.length) {
    const at = lower.indexOf(needle, i);
    if (at < 0) break;
    if (at > i) out.push({ text: text.slice(i, at), hit: false });
    out.push({ text: text.slice(at, at + needle.length), hit: true });
    i = at + needle.length;
  }
  if (i < text.length) out.push({ text: text.slice(i), hit: false });
  return out.length ? out : [{ text, hit: false }];
}

/** A short window of `text` around the first match, or null when the text doesn't contain the query. */
export function snippet(text: string | null | undefined, q: string, radius = 60): string | null {
  if (!text || !q) return null;
  const flat = text.replace(/\s+/g, " ");
  const at = flat.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) return null;
  const start = Math.max(0, at - radius);
  const end = Math.min(flat.length, at + q.length + radius);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}
