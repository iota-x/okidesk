"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, ExternalLink, FolderOpen, Globe, Mail } from "lucide-react";
import { Button, ButtonLink, Field, Input, Modal, Row, SectionLabel, StatusPill, Textarea } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { deleteDraft, restoreSubmission, saveGrade } from "@/app/(app)/submit/actions";
import type { DestinationKind } from "@/lib/types";
import { CancelSubmissionButton } from "./cancel-button";

const destinationIcon = (k: DestinationKind) => ({ portal: Globe, drive: FolderOpen, email: Mail, in_person: Building2 })[k];

export type HistoryItem = {
  id: string;
  title: string;
  meta: string;
  kind: DestinationKind | null;
  grade: string | null;
  feedback: string | null;
  proofUrl: string | null;
  draftHref: string;
};
export type HistorySection = "scheduled" | "ready" | "drafts" | "submitted" | "graded" | "cancelled";

const LABELS: Record<HistorySection, string> = {
  scheduled: "Scheduled",
  ready: "Ready to hand in",
  drafts: "Drafts",
  submitted: "Submitted",
  graded: "Graded",
  cancelled: "Cancelled",
};

function GradeButton({ item }: { item: HistoryItem }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(item.grade ?? "");
  const [feedback, setFeedback] = useState(item.feedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        {item.grade ? "Edit grade" : "Add grade"}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Grade for ${item.title}`}
        footer={
          <Button
            variant="primary"
            size="lg"
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await saveGrade(item.id, grade, feedback);
                if ("error" in r) return setError(r.error);
                setOpen(false);
                toast({ kind: "success", text: "Grade saved." });
                router.refresh();
              })
            }
          >
            Save grade
          </Button>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <Field label="Grade" htmlFor={`g-${item.id}`} error={error} hint="For example 68% or B+.">
            <Input id={`g-${item.id}`} value={grade} onChange={(e) => setGrade(e.target.value)} aria-invalid={error ? true : undefined} />
          </Field>
          <Field label="Feedback (optional)" htmlFor={`f-${item.id}`}>
            <Textarea id={`f-${item.id}`} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  );
}

function RowActions({ section, item }: { section: HistorySection; item: HistoryItem }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  if (section === "scheduled")
    return (
      <div className="flex shrink-0 items-center gap-2">
        <ButtonLink size="sm" variant="outline" href={`/submit/${item.id}/schedule`}>
          Reschedule
        </ButtonLink>
        <CancelSubmissionButton id={item.id} title={item.title} variant="ghost" size="sm" />
        <ButtonLink size="sm" variant="secondary" href={`/submit/${item.id}/scheduled`}>
          Open
        </ButtonLink>
      </div>
    );
  if (section === "ready")
    return (
      <div className="flex shrink-0 items-center gap-2">
        <CancelSubmissionButton id={item.id} title={item.title} variant="ghost" size="sm" />
        <ButtonLink size="sm" variant="primary" href={`/submit/${item.id}/hand-in`}>
          Hand in
        </ButtonLink>
      </div>
    );
  if (section === "drafts")
    return (
      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          loading={pending}
          onClick={() =>
            start(async () => {
              const r = await deleteDraft(item.id);
              if ("error" in r) toast({ kind: "error", text: r.error });
              else {
                toast({ kind: "success", text: `Deleted the draft "${item.title}".` });
                router.refresh();
              }
            })
          }
        >
          Delete
        </Button>
        <ButtonLink size="sm" variant="primary" href={item.draftHref}>
          Continue
        </ButtonLink>
      </div>
    );
  if (section === "submitted" || section === "graded")
    return (
      <div className="flex shrink-0 items-center gap-2">
        {section === "graded" && item.grade ? <StatusPill tone="accent">{item.grade}</StatusPill> : null}
        {item.proofUrl ? (
          <a href={item.proofUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open receipt for ${item.title}`} className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-tint-2">
            <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : null}
        <GradeButton item={item} />
      </div>
    );
  return (
    <Button
      size="sm"
      variant="outline"
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await restoreSubmission(item.id);
          if ("error" in r) toast({ kind: "error", text: r.error });
          else router.refresh();
        })
      }
    >
      Restore
    </Button>
  );
}

export function HistorySectionList({ section, items }: { section: HistorySection; items: HistoryItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={`sec-${section}`}>
      <SectionLabel>
        <span id={`sec-${section}`}>
          {LABELS[section]} ({items.length})
        </span>
      </SectionLabel>
      <ul className="flex flex-col gap-2">
        {items.map((it) => (
          <li key={it.id}>
            <Row
              icon={it.kind ? destinationIcon(it.kind) : undefined}
              title={it.title}
              meta={it.meta}
              chevron={false}
              tone={section === "ready" ? "accent" : "default"}
              trailing={<RowActions section={section} item={it} />}
            />
            {section === "graded" && it.feedback ? <p className="mx-5 mt-1 truncate text-[12px] text-muted">Feedback: {it.feedback}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
