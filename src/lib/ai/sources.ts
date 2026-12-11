// Sources: the rows the assistant read, shown as chips under its answer.
import type { Source } from "@/lib/types";

/** A source plus a short line for result lists ("Fri, Dec 18 · Deadline"). */
export type RichSource = Source & { meta?: string };

export function sourceHref(type: Source["type"], id: string, extra?: { deadlineId?: string | null }): string | undefined {
  switch (type) {
    case "deadline":
      return `/briefs/${id}`;
    case "brief":
      return extra?.deadlineId ? `/briefs/${extra.deadlineId}` : undefined;
    case "event":
      return `/calendar/events/${id}`;
    case "journal":
      return `/journals/${id}`;
    case "module":
      return `/courses/${id}`;
    case "file":
      return `/resources?file=${id}`;
    case "submission":
      return "/submit/history";
  }
}

export const TYPE_LABEL: Record<Source["type"], string> = {
  deadline: "Deadline",
  event: "Event",
  file: "File",
  brief: "Brief",
  journal: "Journal",
  module: "Module",
  submission: "Submission",
};

export function dedupeSources<T extends Source>(list: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const s of list) {
    const k = `${s.type}:${s.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Of everything the tools returned, keep the rows the answer actually used,
 * i.e. whose title appears in the answer text. Never returns more than `cap`.
 */
export function pickUsedSources<T extends Source>(candidates: T[], answer: string, cap = 6): T[] {
  const a = " " + norm(answer) + " ";
  const used = dedupeSources(candidates).filter((s) => {
    const t = norm(s.title);
    return t.length >= 3 && a.includes(" " + t + " ");
  });
  return used.slice(0, cap);
}

/** Group sources for the "Find" screen. */
export function groupSources<T extends Source>(list: T[]): { label: string; items: T[] }[] {
  const groups: { label: string; types: Source["type"][] }[] = [
    { label: "Deadlines", types: ["deadline", "submission"] },
    { label: "Events", types: ["event"] },
    { label: "Files", types: ["file", "brief", "journal", "module"] },
  ];
  return groups
    .map((g) => ({ label: g.label, items: list.filter((s) => g.types.includes(s.type)) }))
    .filter((g) => g.items.length > 0);
}
