import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules, getProfile } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { JournalEditor } from "@/components/features/journals/journal-editor";
import { sanitizeBlocks } from "@/lib/journals";
import type { JournalComment } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function JournalPage(props: PageProps<"/journals/[id]">) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const { supabase, user } = await requireUser();

  const { data: j } = await supabase.from("oki_journals").select("*").eq("id", id).maybeSingle();
  if (!j) notFound();

  const mine = j.user_id === user.id;
  const myEmail = (user.email ?? "").toLowerCase();
  let role: "owner" | "editor" | "viewer" = "owner";
  if (!mine) {
    const { data: s } = await supabase.from("oki_journal_shares").select("role").eq("journal_id", id).eq("email", myEmail).maybeSingle();
    role = s?.role === "editor" ? "editor" : "viewer";
  }

  const [tz, profile, modules, commentsRes, sharesRes, deadlinesRes] = await Promise.all([
    getTz(),
    getProfile(),
    mine ? getModules() : Promise.resolve([]),
    supabase.from("oki_journal_comments").select("*").eq("journal_id", id).order("created_at"),
    mine ? supabase.from("oki_journal_shares").select("id").eq("journal_id", id) : Promise.resolve({ data: [] as { id: string }[] }),
    mine ? supabase.from("oki_deadlines").select("id,title,status").order("due_at").limit(200) : Promise.resolve({ data: [] as { id: string; title: string; status: string }[] }),
  ]);

  // Keep owner_name filled so classmates see who shared the entry.
  if (mine && profile.name && j.owner_name !== profile.name) {
    await supabase.from("oki_journals").update({ owner_name: profile.name }).eq("id", id).eq("user_id", user.id);
    j.owner_name = profile.name;
  }

  return (
    <JournalEditor
      id={id}
      role={role}
      initial={{ title: j.title, blocks: sanitizeBlocks(j.content), moduleId: j.module_id, deadlineId: j.deadline_id, mood: j.mood }}
      visibility={j.visibility}
      ownerName={j.owner_name}
      shareCount={sharesRes.data?.length ?? 0}
      modules={modules.map((m) => ({ id: m.id, name: m.name }))}
      deadlines={(deadlinesRes.data ?? []).map((d) => ({ id: d.id, title: d.title, done: d.status === "done" }))}
      comments={(commentsRes.data ?? []) as JournalComment[]}
      userId={user.id}
      tz={tz}
    />
  );
}
