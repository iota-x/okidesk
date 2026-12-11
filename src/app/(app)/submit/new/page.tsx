import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dueLabel } from "@/lib/format";
import { NewSubmissionForm, type PickDeadline, type PickFile } from "@/components/features/submissions/new-form";
import type { Deadline, Submission } from "@/lib/types";

export const metadata = { title: "New submission · Okidesk" };

export default async function NewSubmissionPage(props: PageProps<"/submit/new">) {
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const preDeadline = one(sp.deadline);
  const editId = one(sp.id);
  const { supabase, user } = await requireUser();
  const [modules, tz] = await Promise.all([getModules(), getTz()]);

  let existing: Submission | null = null;
  if (editId) {
    const { data } = await supabase.from("oki_submissions").select("*").eq("id", editId).maybeSingle();
    existing = (data as Submission | null) ?? null;
  }
  const wantedDeadline = existing?.deadline_id ?? preDeadline;

  const [{ data: dls }, { data: files }, { data: briefs }] = await Promise.all([
    supabase.from("oki_deadlines").select("id,title,module_id,due_at,status").order("due_at"),
    supabase.from("oki_files").select("id,module_id,name,kind,size,is_draft").in("kind", ["file", "link"]).order("created_at", { ascending: false }).limit(300),
    supabase.from("oki_briefs").select("deadline_id,title").not("deadline_id", "is", null),
  ]);
  const deadlines: PickDeadline[] = ((dls ?? []) as Pick<Deadline, "id" | "title" | "module_id" | "due_at" | "status">[])
    .filter((d) => d.status !== "done" || d.id === wantedDeadline)
    .map((d) => ({ id: d.id, title: d.title, module_id: d.module_id, dueLabel: dueLabel(d.due_at, tz) }));
  const briefMap: Record<string, { title: string }> = {};
  for (const b of briefs ?? []) if (b.deadline_id) briefMap[b.deadline_id] = { title: b.title };

  let pool = (files ?? []) as PickFile[];
  // files already attached to this draft must be in the pool even if the list was capped
  const missing = (existing?.file_ids ?? []).filter((id) => !pool.some((f) => f.id === id));
  if (missing.length) {
    const { data: extra } = await supabase.from("oki_files").select("id,module_id,name,kind,size,is_draft").in("id", missing);
    pool = [...pool, ...((extra ?? []) as PickFile[])];
  }

  return (
    <>
      <PageHeader title="New submission" back={existing ? { href: `/submit/${existing.id}/review`, label: "Review" } : undefined} />
      <NewSubmissionForm
        userId={user.id}
        modules={modules.map((m) => ({ id: m.id, name: m.name }))}
        deadlines={deadlines}
        briefs={briefMap}
        files={pool}
        initial={{ submissionId: existing?.id ?? null, deadlineId: deadlines.some((d) => d.id === wantedDeadline) ? wantedDeadline : null, fileIds: existing?.file_ids ?? [] }}
      />
    </>
  );
}
