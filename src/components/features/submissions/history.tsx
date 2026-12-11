import { ButtonLink, FloatingActions, PageHeader } from "@/components/ui";
import { EmptyNote } from "./bits";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dueLabel } from "@/lib/format";
import { groupSubmissions, nextDraftStep } from "@/lib/submissions";
import type { Deadline, Destination, Submission } from "@/lib/types";
import { HistorySectionList, type HistoryItem, type HistorySection } from "./history-rows";
import { SubmissionReminders } from "./reminders";

const ORDER: HistorySection[] = ["ready", "scheduled", "drafts", "submitted", "graded", "cancelled"];

/** Screen 16. Used by both /submit and /submit/history. */
export async function SubmissionHistory() {
  const { supabase } = await requireUser();
  const [modules, tz] = await Promise.all([getModules(), getTz()]);
  const [{ data: subs }, { data: dls }, { data: dests }] = await Promise.all([
    supabase.from("oki_submissions").select("*").order("created_at", { ascending: false }),
    supabase.from("oki_deadlines").select("id,title,module_id,due_at"),
    supabase.from("oki_destinations").select("id,label,kind"),
  ]);
  const submissions = (subs ?? []) as Submission[];
  const dlMap = new Map(((dls ?? []) as Pick<Deadline, "id" | "title" | "module_id" | "due_at">[]).map((d) => [d.id, d]));
  const destMap = new Map(((dests ?? []) as Pick<Destination, "id" | "label" | "kind">[]).map((d) => [d.id, d]));

  const toItem = (s: Submission): HistoryItem => {
    const dl = s.deadline_id ? dlMap.get(s.deadline_id) : undefined;
    const dest = s.destination_id ? destMap.get(s.destination_id) : undefined;
    const mod = modules.find((m) => m.id === dl?.module_id);
    const step = nextDraftStep(s);
    const parts = [
      mod?.name,
      dest ? `to ${dest.label}` : "No destination yet",
      s.status === "scheduled" && s.scheduled_for ? `hand in ${dueLabel(s.scheduled_for, tz)}` : null,
      (s.status === "submitted" || s.status === "graded") && s.submitted_at ? `handed in ${dueLabel(s.submitted_at, tz)}` : null,
      dl ? `due ${dueLabel(dl.due_at, tz)}` : null,
    ].filter(Boolean);
    return {
      id: s.id,
      title: s.title,
      meta: parts.join(" · "),
      kind: dest?.kind ?? null,
      grade: s.grade,
      feedback: s.feedback,
      proofUrl: s.proof_url,
      draftHref: step === "files" ? `/submit/new?id=${s.id}` : `/submit/${s.id}/${step}`,
    };
  };

  const g = groupSubmissions(submissions);
  const sections = ORDER.map((k) => [k, g[k].map(toItem)] as const).filter(([, items]) => items.length > 0);

  return (
    <>
      <SubmissionReminders />
      <PageHeader title="Submissions" subtitle="Okidesk reminds you and has your file ready. You hand it in, then tell us it's done." />
      <div className="flex max-w-[860px] flex-col gap-7">
        {sections.length === 0 ? (
          <EmptyNote
            icon="clipboard"
            title="Nothing prepared yet"
            body="Prepare a hand-in: pick the assignment and file, say where it goes, and choose when we remind you."
            action={
              <ButtonLink href="/submit/new" variant="primary">
                New submission
              </ButtonLink>
            }
          />
        ) : (
          sections.map(([k, items]) => <HistorySectionList key={k} section={k} items={items} />)
        )}
      </div>
      <FloatingActions>
        <ButtonLink href="/submit/new" variant="primary">
          + New submission
        </ButtonLink>
      </FloatingActions>
    </>
  );
}
