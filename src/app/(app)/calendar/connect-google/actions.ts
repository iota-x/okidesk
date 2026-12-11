"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { fetchIcsText, IcsFetchError, normalizeCalendarUrl } from "@/lib/import/fetch-ics";
import { parseIcs } from "@/lib/import/ics";
import { icsCalendarName, syncIcsConnection, upsertGoogleEvents } from "@/lib/import/sync";

export type ConnectResult = { error: string } | { ok: true; added: number; updated: number; total: number };

function refresh() {
  for (const p of ["/calendar", "/home", "/calendar/connect-google", "/calendar/import"]) revalidatePath(p);
}

export async function connectGoogleCalendar(fd: FormData): Promise<ConnectResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const url = normalizeCalendarUrl(String(fd.get("url") ?? ""));
  if (!url) return { error: "Paste the Secret address in iCal format first. The steps above show where to find it." };
  const tz = await getTz();
  try {
    const text = await fetchIcsText(url);
    const events = parseIcs(text, { tz });
    const label = icsCalendarName(text) ?? "Google Calendar";
    const { data: conn, error } = await supabase
      .from("oki_connections")
      .insert({ user_id: auth.user.id, provider: "google_calendar", label, status: "connected", url })
      .select("id")
      .single();
    if (error || !conn) {
      if (error?.code === "23505") {
        const { data: existing } = await supabase.from("oki_connections").select("id").eq("provider", "google_calendar").eq("url", url).maybeSingle();
        if (existing) {
          const r = await syncIcsConnection(existing.id);
          refresh();
          return "error" in r ? r : { ok: true, added: r.added, updated: r.updated, total: r.total };
        }
      }
      return { error: "We couldn't save the connection. Check your connection and try again." };
    }
    const r = await upsertGoogleEvents(supabase, auth.user.id, events, tz);
    await supabase.from("oki_connections").update({ last_synced_at: new Date().toISOString() }).eq("id", conn.id);
    refresh();
    return { ok: true, added: r.added, updated: r.updated, total: r.total };
  } catch (e) {
    if (e instanceof IcsFetchError) return { error: e.message };
    return { error: "We fetched the calendar but couldn't save the events. Try again in a minute." };
  }
}

export async function syncNow(connectionId: string): Promise<ConnectResult> {
  const r = await syncIcsConnection(connectionId);
  refresh();
  return "error" in r ? r : { ok: true, added: r.added, updated: r.updated, total: r.total };
}

/** Remove the connection. With removeEvents, also delete the events that came from the calendar feed. */
export async function disconnectGoogleCalendar(connectionId: string, removeEvents: boolean): Promise<{ error: string } | { ok: true; removed: number }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const { data: conn } = await supabase.from("oki_connections").select("id,url").eq("id", connectionId).maybeSingle();
  if (!conn) return { error: "That connection is already gone." };
  let removed = 0;
  if (removeEvents) {
    // Events do not record which feed they came from, so read the feed again to learn which UIDs are its own.
    let uids: string[] | null = null;
    try {
      if (conn.url) uids = parseIcs(await fetchIcsText(conn.url), { tz: await getTz() }).map((e) => e.uid);
    } catch {
      uids = null;
    }
    if (uids) {
      for (let i = 0; i < uids.length; i += 100) {
        const { data } = await supabase.from("oki_events").delete().eq("source", "google").in("external_id", uids.slice(i, i + 100)).select("id");
        removed += data?.length ?? 0;
      }
    } else {
      const { count } = await supabase.from("oki_connections").select("id", { count: "exact", head: true }).eq("provider", "google_calendar");
      if ((count ?? 0) > 1) return { error: "Google no longer answers for this calendar, and you have more than one connected, so we can't tell which events belong to it. Keep the events, or remove them from the calendar by hand." };
      const { data } = await supabase.from("oki_events").delete().eq("source", "google").select("id");
      removed = data?.length ?? 0;
    }
  }
  const { error } = await supabase.from("oki_connections").delete().eq("id", connectionId);
  if (error) return { error: "We couldn't disconnect. Try again." };
  refresh();
  return { ok: true, removed };
}
