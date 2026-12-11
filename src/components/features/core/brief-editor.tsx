"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText, Pencil, Paperclip } from "lucide-react";
import { Button, ButtonLink, Field, IconTile, Input, Textarea } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { saveBrief } from "@/app/(app)/courses/actions";
import { useRun } from "./use-run";

export function BriefEditor({ deadlineId, brief }: { deadlineId: string; brief: { title: string; body: string } | null }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const { run, pending, error, setError } = useRun();

  const form = (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(
          () => saveBrief(deadlineId, fd),
          () => {
            setEditing(false);
            toast({ kind: "success", text: "Brief saved" });
            router.refresh();
          },
        );
      }}
    >
      <Field label="Brief title" htmlFor="b-title">
        <Input id="b-title" name="title" defaultValue={brief?.title ?? ""} placeholder="Essay brief" />
      </Field>
      <Field label="Brief text" htmlFor="b-body" error={error}>
        <Textarea id="b-body" name="body" rows={10} defaultValue={brief?.body ?? ""} placeholder="Paste the assignment text here" autoFocus={!!brief} aria-invalid={error ? true : undefined} className="rounded-[18px]!" />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" loading={pending}>
          Save brief
        </Button>
        {brief ? (
          <Button
            variant="secondary"
            onClick={() => {
              setEditing(false);
              setError(null);
            }}
          >
            Cancel
          </Button>
        ) : (
          <ButtonLink href={`/resources/new?deadline=${deadlineId}`} variant="secondary" icon={Paperclip}>
            Attach a file
          </ButtonLink>
        )}
      </div>
    </form>
  );

  if (!brief) {
    return (
      <div className="flex flex-col gap-4 rounded-[22px] border-[1.25px] border-dashed border-line bg-surface p-6">
        <div className="flex items-center gap-3">
          <IconTile icon={FileText} />
          <div>
            <p className="text-[14px] font-bold text-ink">Paste the brief</p>
            <p className="text-[13px] text-muted">Keep the assignment text here so you and the AI assistant can find it.</p>
          </div>
        </div>
        {form}
      </div>
    );
  }
  if (editing) return <div className="rounded-[22px] border-[1.25px] border-line bg-surface p-6">{form}</div>;
  return (
    <div className="rounded-[22px] border-[1.25px] border-line bg-surface p-6">
      <div className="mb-3 flex items-start justify-between gap-4">
        <h3 className="text-[16px] font-bold leading-[22px] text-ink">{brief.title}</h3>
        <Button size="sm" variant="outline" icon={Pencil} onClick={() => setEditing(true)}>
          Edit brief
        </Button>
      </div>
      <p className="whitespace-pre-wrap text-[14px] leading-[22px] text-ink">{brief.body}</p>
    </div>
  );
}
