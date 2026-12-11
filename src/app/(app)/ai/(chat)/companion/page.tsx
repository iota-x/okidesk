import type { Metadata } from "next";
import { CompanionView, type Fact } from "@/components/features/ai/companion-view";
import { aiConfigured } from "@/lib/ai/model";
import { getProfile } from "@/lib/data";
import { normalizeSettings } from "@/lib/ai/settings";
import { addDays, buildItems } from "@/lib/calendar";
import { dueLabel, isoToLocal, localToISO, timeLabel } from "@/lib/format";
import { getTz } from "@/lib/server-tz";
import { requireUser } from "@/lib/supabase/server";
import type { CalEvent, Deadline, Message } from "@/lib/types";

export const metadata: Metadata = { title: "Companion · Okidesk" };

export default async function CompanionPage() {
  const { supabase } = await requireUser();
  const [profile, tz] = await Promise.all([getProfile(), getTz()]);
  const now = new Date();
  const today = isoToLocal(now.toISOString(), tz).date;
  const hour = Number(isoToLocal(now.toISOString(), tz).time.slice(0, 2));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const prefs = normalizeSettings(profile.ai_settings);
  let facts: Fact[] = [];
  let threadId: string | null = null;
  let messages: Message[] = [];
  {
    const startOfToday = localToISO(today, "00:00", tz);
    const [{ data: dls }, { data: evs }, { data: th }] = await Promise.all([
      prefs.use_calendar ? supabase.from("oki_deadlines").select("*").neq("status", "done").gte("due_at", startOfToday).order("due_at").limit(30) : Promise.resolve({ data: [] }),
      prefs.use_calendar ? supabase.from("oki_events").select("*").limit(300) : Promise.resolve({ data: [] }),
      supabase.from("oki_chat_threads").select("id").eq("mode", "companion").gte("created_at", startOfToday).order("created_at", { ascending: false }).limit(1),
    ]);
    const items = buildItems({ events: (evs ?? []) as CalEvent[], deadlines: (dls ?? []) as Deadline[], fromKey: today, toKey: addDays(today, 7), tz });
    facts = items
      .filter((i) => (i.kind === "deadline" ? true : i.endsAt ? new Date(i.endsAt) > now : new Date(i.startsAt) > now))
      .slice(0, 4)
      .map((i) => ({
        id: i.id,
        kind: i.kind === "deadline" ? "deadline" : "event",
        title: i.title,
        meta: i.kind === "deadline" ? `${dueLabel(i.startsAt, tz, now)} · Deadline` : `${i.day === today ? "Today" : dueLabel(i.startsAt, tz, now)} ${i.day === today ? timeLabel(i.startsAt, tz) : ""} · ${i.kind === "exam" ? "Exam" : "Class or event"}`.replace(/\s+/g, " "),
        href: i.href,
      }));
    threadId = th?.[0]?.id ?? null;
    if (threadId) {
      const { data: m } = await supabase.from("oki_messages").select("*").eq("thread_id", threadId).order("created_at");
      messages = (m ?? []) as Message[];
    }
  }
  return <CompanionView key={threadId ?? "new"} calendarOn={prefs.use_calendar} name={profile.name.split(" ")[0] ?? ""} greeting={greeting} facts={facts} threadId={threadId} initialMessages={messages} aiReady={aiConfigured()} />;
}
