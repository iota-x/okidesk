"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, Modal, Row, SectionLabel, Toggle } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { cancelSharedItems, saveSharedDraft, saveSharedItems } from "@/app/(app)/resources/save/actions";
import { iconFor, kindLabel, type ModuleOpt } from "./shared";

export type SharedItem = { id: string; name: string; kind: "file" | "link" | "note"; mime: string | null };
type Draft = { kind: "link" | "note"; name: string; url?: string; text?: string } | null;

export function SaveSheet({ items, draft, modules, note }: { items: SharedItem[]; draft: Draft; modules: ModuleOpt[]; note: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [asBrief, setAsBrief] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const rows = items.length ? items : draft ? [{ id: "draft", name: draft.name, kind: draft.kind, mime: null }] : [];
  const canBrief = rows.length === 1 && rows[0].kind !== "link";

  function save() {
    setError(null);
    start(async () => {
      const r = draft && !items.length
        ? await saveSharedDraft({ ...draft, moduleId, asBrief: asBrief && canBrief })
        : await saveSharedItems({ ids: items.map((i) => i.id), moduleId, asBrief: asBrief && canBrief });
      if ("error" in r) return setError(r.error);
      toast({ kind: "success", text: r.count > 1 ? `Saved ${r.count} items to Resources.` : "Saved to Resources." });
      router.push("/resources");
    });
  }
  function cancel() {
    start(async () => {
      if (items.length) await cancelSharedItems(items.map((i) => i.id));
      router.push("/resources");
    });
  }

  return (
    <Modal
      open
      onClose={cancel}
      title="Save to Okidesk"
      width={540}
      footer={
        <>
          {error ? (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button variant="primary" size="lg" loading={pending} onClick={save}>
            Save to Inbox
          </Button>
          <Button variant="secondary" size="lg" onClick={cancel} disabled={pending}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {note ? <p className="text-[13px] text-warn">{note}</p> : null}
        <div className="flex flex-col gap-2">
          {rows.map((i) => (
            <Row key={i.id} icon={iconFor(i)} title={i.name} meta={`Shared · ${kindLabel(i)}`} />
          ))}
        </div>
        <div>
          <SectionLabel>Tag a course (optional)</SectionLabel>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tag a course">
            {modules.map((m) => (
              <Chip key={m.id} selected={moduleId === m.id} onClick={() => setModuleId(moduleId === m.id ? null : m.id)}>
                {m.name}
              </Chip>
            ))}
            <Chip selected={moduleId === null} onClick={() => setModuleId(null)}>
              Skip
            </Chip>
          </div>
        </div>
        <div className="flex min-h-[52px] items-center justify-between rounded-[30px] border-[1.25px] border-line px-4">
          <span className="text-[14px] font-bold text-ink">Mark as assignment brief</span>
          <Toggle checked={asBrief && canBrief} onChange={setAsBrief} label="Mark as assignment brief" disabled={!canBrief} />
        </div>
        {!canBrief ? <p className="-mt-3 text-[12px] text-muted">A brief needs a single file or note. Links can&apos;t be briefs.</p> : null}
      </div>
    </Modal>
  );
}
