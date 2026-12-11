"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { localToISO } from "@/lib/format";
import { validYmd, type ImportItem } from "@/lib/import/detect";

export type ConfirmResult = { error: string } | { ok: true; count: number; eventIds: string[]; deadlineIds: string[] };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS = ["deadline", "class", "exam", "event"] as const;

function clean(raw: ImportItem[]): { items: ImportItem[]; bad: number } {
  const items: ImportItem[] = [];
  let bad = 0;
  for (const it of raw.slice(0, 400)) {
    const title = String(it.title ?? "").trim().slice(0, 200);
    const m = DATE_RE.test(String(it.date)) ? String(it.date).split("-").map(Number) : null;
    const time = it.time && TIME_RE.test(it.time) ? it.time : null;
    if (!title || !m || !validYmd(m[0], m[1], m[2]) || !KINDS.includes(it.kind)) {
      if (it.accepted) bad++;
      continue;
    }
    items.push({
      ...it,
      title,
      time,
      end_time: it.end_time && TIME_RE.test(it.end_time) && time && it.end_time > time ? it.end_time : null,
      end_date: it.end_date && DATE_RE.test(it.end_date) && it.end_date > it.date ? it.end_date : null,
      repeat: it.repeat === "weekly" && it.kind !== "deadline" ? "weekly" : undefined,
      module: it.module ? String(it.module) : null,
      confidence: Math.max(0, Math.min(1, Number(it.confidence) || 0)),
      accepted: Boolean(it.accepted),
    });
  }
  return { items, bad };
}

/** Create the ticked items as events / deadlines. Nothing reaches the calendar before this runs. */
export async function confirmImport(importId: string, rawItems: ImportItem[]): Promise<ConfirmResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const { data: imp } = await supabase.from("oki_imports").select("id,status").eq("id", importId).maybeSingle();
  if (!imp) return { error: "We can't find that import any more. Start a new import from the calendar." };
  if (imp.status !== "review") return { error: "This import was already added or discarded. Start a new import if you need more." };

  const { items, bad } = clean(rawItems);
  const chosen = items.filter((i) => i.accepted);
  if (bad) return { error: `${bad} ticked item${bad === 1 ? " has" : "s have"} no title or a date that doesn't exist. Open Edit and fix ${bad === 1 ? "it" : "them"}, or untick.` };
  if (!chosen.length) return { error: "Tick at least one item to add, or choose Discard." };

  const tz = await getTz();
  const { data: mods } = await supabase.from("oki_modules").select("id,name").eq("archived", false);
  const modId = (name: string | null) => (name ? (mods ?? []).find((m) => m.name.toLowerCase() === name.toLowerCase())?.id ?? null : null);

  const deadlines = chosen
    .filter((i) => i.kind === "deadline")
    .map((i) => ({ user_id: auth.user.id, module_id: modId(i.module), title: i.title, due_at: localToISO(i.date, i.time ?? "23:59", tz), source: "import", status: "todo", notes: i.snippet ? `Imported from: ${i.snippet}`.slice(0, 500) : null }));
  const events = chosen
    .filter((i) => i.kind !== "deadline")
    .map((i) => {
      const allDay = !i.time;
      const startsAt = localToISO(i.date, i.time ?? "00:00", tz);
      let endsAt: string | null = null;
      if (i.end_date) endsAt = localToISO(i.end_date, i.end_time ?? "23:59", tz);
      else if (i.end_time && i.time) endsAt = localToISO(i.date, i.end_time, tz);
      return {
        user_id: auth.user.id,
        module_id: modId(i.module),
        title: i.title,
        kind: i.kind,
        starts_at: startsAt,
        ends_at: endsAt,
        all_day: allDay,
        repeat: i.repeat === "weekly" ? "weekly" : "none",
        source: "import",
      };
    });

  const eventIds: string[] = [];
  const deadlineIds: string[] = [];
  if (events.length) {
    const { data, error } = await supabase.from("oki_events").insert(events).select("id");
    if (error) return { error: "We couldn't add the events. Nothing was saved. Check your connection and try again." };
    eventIds.push(...(data ?? []).map((r) => r.id));
  }
  if (deadlines.length) {
    const { data, error } = await supabase.from("oki_deadlines").insert(deadlines).select("id");
    if (error) {
      if (eventIds.length) await supabase.from("oki_events").delete().in("id", eventIds);
      return { error: "We couldn't add the deadlines. Nothing was saved. Check your connection and try again." };
    }
    deadlineIds.push(...(data ?? []).map((r) => r.id));
  }
  await supabase.from("oki_imports").update({ status: "done", detected: items }).eq("id", importId);
  for (const p of ["/calendar", "/home", "/calendar/import"]) revalidatePath(p);
  return { ok: true, count: eventIds.length + deadlineIds.length, eventIds, deadlineIds };
}

/** Delete what confirmImport created and put the import back to review. */
export async function undoImport(importId: string, eventIds: string[], deadlineIds: string[]): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  if (eventIds.length) {
    const { error } = await supabase.from("oki_events").delete().in("id", eventIds.slice(0, 500));
    if (error) return { error: "We couldn't undo that. Delete the items from the calendar by hand." };
  }
  if (deadlineIds.length) {
    const { error } = await supabase.from("oki_deadlines").delete().in("id", deadlineIds.slice(0, 500));
    if (error) return { error: "We couldn't undo that. Delete the items from the calendar by hand." };
  }
  await supabase.from("oki_imports").update({ status: "review" }).eq("id", importId);
  for (const p of ["/calendar", "/home"]) revalidatePath(p);
  return { ok: true };
}

export async function discardImport(importId: string): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient();
  const { error } = await supabase.from("oki_imports").update({ status: "discarded" }).eq("id", importId).eq("status", "review");
  if (error) return { error: "We couldn't discard that. Try again." };
  revalidatePath("/calendar/import");
  return { ok: true };
}
