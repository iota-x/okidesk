// Small shared bits for the core-loop screens (no "use client", safe on both sides).
export type ActionResult = { ok: true; id?: string } | { ok?: false; error: string };

export const MODULE_COLORS = ["sky", "teal", "indigo", "rose", "amber", "lime", "violet", "slate"] as const;
/** Tailwind palette classes for a module colour dot (the palette is the module's own choice, not a UI token). */
export const COLOR_DOT: Record<string, string> = {
  sky: "bg-sky-400",
  teal: "bg-teal-400",
  indigo: "bg-indigo-400",
  rose: "bg-rose-400",
  amber: "bg-amber-400",
  lime: "bg-lime-500",
  violet: "bg-violet-400",
  slate: "bg-slate-400",
};
export function colorDot(color: string | null | undefined) {
  return COLOR_DOT[color ?? ""] ?? COLOR_DOT.sky;
}
