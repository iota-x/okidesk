import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules, getProfile } from "@/lib/data";
import { JournalEditor } from "@/components/features/journals/journal-editor";
import { emailName, toCanvas } from "@/lib/journals";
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

  const [profile, modules, commentsRes, sharesRes, deadlinesRes, filesRes] = await Promise.all([
    getProfile(),
    mine ? getModules() : Promise.resolve([]),
    supabase.from("oki_journal_comments").select("*").eq("journal_id", id).order("created_at"),
    supabase.from("oki_journal_shares").select("email").eq("journal_id", id),
    mine ? supabase.from("oki_deadlines").select("id,title,status").order("due_at").limit(200) : Promise.resolve({ data: [] as { id: string; title: string; status: string }[] }),
    supabase.from("oki_files").select("id,name,kind").eq("is_draft", false).order("created_at", { ascending: false }).limit(300),
  ]);
  const userName = profile.name?.trim() || user.email?.split("@")[0] || "You";

  // Keep owner_name filled so classmates see who shared the entry.
  if (mine && profile.name && j.owner_name !== profile.name) {
    await supabase.from("oki_journals").update({ owner_name: profile.name }).eq("id", id).eq("user_id", user.id);
    j.owner_name = profile.name;
  }

  return (
    <JournalEditor
      id={id}
      role={role}
      initial={{ title: j.title, canvas: toCanvas(j.content, j.owner_name ?? undefined), moduleId: j.module_id, deadlineId: j.deadline_id, mood: j.mood }}
      visibility={j.visibility}
      ownerName={j.owner_name}
      shareCount={mine ? (sharesRes.data?.length ?? 0) : 0}
      modules={modules.map((m) => ({ id: m.id, name: m.name }))}
      deadlines={(deadlinesRes.data ?? []).map((d) => ({ id: d.id, title: d.title, done: d.status === "done" }))}
      files={(filesRes.data ?? []).map((f) => ({ id: f.id as string, name: f.name as string, kind: f.kind as string }))}
      comments={(commentsRes.data ?? []) as JournalComment[]}
      people={[j.owner_name, ...(sharesRes.data ?? []).map((s) => emailName(s.email as string))].filter((n): n is string => Boolean(n))}
      userId={user.id}
      userName={userName}
    />
  );
}
