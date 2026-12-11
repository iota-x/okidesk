import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { isoToLocal } from "@/lib/format";
import { matchModule } from "./detect";
import { eventKind, isRelevant } from "./ics-items";
import { fetchIcsText, IcsFetchError } from "./fetch-ics";
import { parseIcs, type IcsEvent } from "./ics";

export type SyncResult = { ok: true; added: number; updated: number; total: number; skipped: number; label: string | null } | { error: string };

const MAX_EVENTS = 1500;

/** Calendar name from the feed (X-WR-CALNAME), used as the connection label. */
export function icsCalendarName(text: string) {
  const m = /^X-WR-CALNAME[^:]*:(.+)$/im.exec(text.replace(/\r\n[ \t]/g, ""));
  return m ? m[1].replace(/\\([,;])/g, "$1").trim().slice(0, 80) : null;
}

/**
 * Write feed events to oki_events as source='google', keyed by external_id = UID.
 * Existing rows (same UID) are updated in place, so syncing twice never duplicates.
 * Events deleted in Google are not removed here.
 */
export async function upsertGoogleEvents(supabase: SupabaseClient, userId: string, events: IcsEvent[], tz: string) {
  const today = isoToLocal(new Date().toISOString(), tz).date;
  const relevant = events.filter((e) => isRelevant(e, today, tz)).slice(0, MAX_EVENTS);
  const { data: mods } = await supabase.from("oki_modules").select("id,name,code").eq("archived", false);
  const modules = (mods ?? []) as { id: string; name: string; code: string | null }[];

  const uids = relevant.map((e) => e.uid);
  const existing = new Map<string, { id: string; module_id: string | null; kind: string }>();
  for (let i = 0; i < uids.length; i += 100) {
    const { data } = await supabase.from("oki_events").select("id,external_id,module_id,kind").eq("source", "google").in("external_id", uids.slice(i, i + 100));
    for (const r of data ?? []) existing.set(r.external_id as string, { id: r.id, module_id: r.module_id, kind: r.kind });
  }

  const inserts: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  for (const e of relevant) {
    const prev = existing.get(e.uid);
    const modName = matchModule(`${e.title} ${e.location ?? ""}`, modules);
    const guessed = modules.find((m) => m.name === modName)?.id ?? null;
    const row = {
      user_id: userId,
      title: e.title.slice(0, 200),
      starts_at: e.startsAt,
      ends_at: e.endsAt,
      all_day: e.allDay,
      location: e.location,
      notes: e.notes ? e.notes.slice(0, 2000) : null,
      repeat: e.repeat,
      repeat_until: e.repeatUntil,
      source: "google",
      external_id: e.uid,
    };
    if (prev) updates.push({ ...row, id: prev.id, kind: prev.kind, module_id: prev.module_id ?? guessed });
    else inserts.push({ ...row, kind: eventKind(e.title), module_id: guessed });
  }
  for (let i = 0; i < inserts.length; i += 200) {
    const { error } = await supabase.from("oki_events").insert(inserts.slice(i, i + 200));
    if (error) throw new Error("insert failed");
  }
  for (let i = 0; i < updates.length; i += 200) {
    const { error } = await supabase.from("oki_events").upsert(updates.slice(i, i + 200), { onConflict: "id" });
    if (error) throw new Error("update failed");
  }
  return { added: inserts.length, updated: updates.length, total: relevant.length, skipped: events.length - relevant.length };
}

/** Fetch the connection's feed again and import what changed. Safe to call from anywhere on the server. */
export async function syncIcsConnection(connectionId: string): Promise<SyncResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const { data: conn } = await supabase.from("oki_connections").select("id,url,label").eq("id", connectionId).maybeSingle();
  if (!conn?.url) return { error: "That connection no longer exists. Connect the calendar again." };
  const tz = await getTz();
  try {
    const text = await fetchIcsText(conn.url);
    const events = parseIcs(text, { tz });
    const r = await upsertGoogleEvents(supabase, auth.user.id, events, tz);
    await supabase.from("oki_connections").update({ last_synced_at: new Date().toISOString(), status: "connected", label: conn.label ?? icsCalendarName(text) }).eq("id", conn.id);
    return { ok: true, ...r, label: conn.label ?? icsCalendarName(text) };
  } catch (e) {
    await supabase.from("oki_connections").update({ status: "error" }).eq("id", conn.id);
    if (e instanceof IcsFetchError) return { error: e.message };
    return { error: "We fetched the calendar but couldn't save the events. Try Sync now again in a minute." };
  }
}

