import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { relative, timeLabel } from "@/lib/format";
import { dayLabel } from "@/lib/calendar";
import type { Brief, Deadline, Journal, OkiFile } from "@/lib/types";
import { FloatingActions, PageHeader, SectionLabel, StatusPill } from "@/components/ui";
import { CButtonLink, CRow } from "@/components/features/core/core-ui";
import { BriefEditor } from "@/components/features/core/brief-editor";
import { EditDeadlineButton, StatusChips } from "@/components/features/core/deadline-ui";
import { deadlineVM } from "@/components/features/core/vm";

export default async function BriefPage(props: PageProps<"/briefs/[deadlineId]">) {
  const { deadlineId } = await props.params;
  const { supabase } = await requireUser();
  const tz = await getTz();
  const now = new Date();
  const { data } = await supabase.from("oki_deadlines").select("*").eq("id", deadlineId).maybeSingle();
  if (!data) notFound();
  const deadline = data as Deadline;

  const [modules, briefRes, filesRes, journalsRes] = await Promise.all([
    getModules(),
    supabase.from("oki_briefs").select("*").eq("deadline_id", deadlineId).maybeSingle(),
    supabase.from("oki_files").select("*").eq("deadline_id", deadlineId).order("created_at", { ascending: false }),
    supabase.from("oki_journals").select("*").eq("deadline_id", deadlineId).order("updated_at", { ascending: false }),
  ]);
  const brief = (briefRes.data ?? null) as Brief | null;
  const files = (filesRes.data ?? []) as OkiFile[];
  const journals = (journalsRes.data ?? []) as Journal[];
  let attached: OkiFile | null = null;
  if (brief?.file_id) {
    const { data: f } = await supabase.from("oki_files").select("*").eq("id", brief.file_id).maybeSingle();
    attached = (f ?? null) as OkiFile | null;
  }
  const mod = modules.find((m) => m.id === deadline.module_id);
  const overdue = deadline.status !== "done" && new Date(deadline.due_at) < now;
  const subtitle = `${mod ? mod.name + " · " : ""}${dayLabel(deadline.due_at, tz)} · ${timeLabel(deadline.due_at, tz)}${deadline.weight ? ` · ${deadline.weight}` : ""}`;
  const moduleOptions = modules.map((m) => ({ id: m.id, name: m.name }));
  const vm = deadlineVM(deadline, tz, now);

  return (
    <div className="max-w-[1104px]">
      <PageHeader
        back={mod ? { href: `/courses/${mod.id}`, label: mod.name } : { href: "/calendar", label: "Calendar" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {deadline.title}
            {overdue ? <StatusPill tone="warn">Overdue</StatusPill> : null}
          </span>
        }
        subtitle={subtitle}
        actions={<EditDeadlineButton deadline={vm} modules={moduleOptions} />}
      />
      <div className="mb-6">
        <StatusChips id={deadline.id} status={deadline.status} />
      </div>

      <div className="grid max-w-[728px] gap-6">
        <section aria-label="Brief">
          <SectionLabel>Brief</SectionLabel>
          <div className="flex flex-col gap-2">
            <BriefEditor deadlineId={deadline.id} brief={brief ? { title: brief.title, body: brief.body } : null} />
            {attached ? <CRow href={`/resources/${attached.id}`} icon="file" title={attached.name} meta="Attached to this brief" /> : null}
          </div>
        </section>

        <section aria-label="Linked files">
          <SectionLabel>Linked files</SectionLabel>
          <div className="flex flex-col gap-2">
            {files.length === 0 ? (
              <p className="text-[13px] text-muted">Nothing linked yet. Files you attach to this deadline show up here.</p>
            ) : (
              files.map((f) => (
                <CRow key={f.id} href={`/resources/${f.id}`} icon={f.kind === "link" ? "link" : f.kind === "note" ? "note" : "file"} title={f.name} meta={f.kind === "link" ? "Link" : f.kind === "note" ? "Note" : "File"} />
              ))
            )}
            <div>
              <CButtonLink href={`/resources/new?deadline=${deadline.id}`} variant="outline" size="sm" icon="paperclip">
                Attach a file
              </CButtonLink>
            </div>
          </div>
        </section>

        <section aria-label="Linked journals">
          <SectionLabel>Linked journals</SectionLabel>
          <div className="flex flex-col gap-2">
            {journals.length === 0 ? (
              <p className="text-[13px] text-muted">No journal entries for this deadline yet.</p>
            ) : (
              journals.map((j) => (
                <CRow key={j.id} href={`/journals/${j.id}`} icon="journal" title={j.title} meta={`${j.visibility === "shared" ? "Shared" : "Private"} · edited ${relative(j.updated_at, now)}`} />
              ))
            )}
            <div>
              <CButtonLink href={`/journals/new?deadline=${deadline.id}${mod ? `&module=${mod.id}` : ""}`} variant="outline" size="sm" icon="journal">
                Add journal entry
              </CButtonLink>
            </div>
          </div>
        </section>
      </div>

      <FloatingActions>
        {brief ? (
          <CButtonLink href={`/ai/summarize?brief=${brief.id}`} variant="secondary" icon="sparkles">
            Summarize with AI
          </CButtonLink>
        ) : null}
        <CButtonLink href={`/submit/new?deadline=${deadline.id}`} variant="primary">
          Start submission
        </CButtonLink>
      </FloatingActions>
    </div>
  );
}
