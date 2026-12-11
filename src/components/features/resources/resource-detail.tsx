"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Button, ButtonLink, Field, Input, Modal, Select } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { bytes, dateLabel } from "@/lib/format";
import { deleteResource, markAsBrief, resourcePreview, updateResource } from "@/app/(app)/resources/actions";
import { kindLabel, type DeadlineOpt, type ModuleOpt, type ResourceVM } from "./shared";

export function ResourceDetail({ file, modules, deadlines, tz, focusModule, onClose }: { file: ResourceVM; modules: ModuleOpt[]; deadlines: DeadlineOpt[]; tz: string; focusModule?: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(file.name);
  const [moduleId, setModuleId] = useState(file.module_id ?? "");
  const [deadlineId, setDeadlineId] = useState(file.deadline_id ?? "");
  const [preview, setPreview] = useState<{ state: "loading" | "none" | "ready"; url?: string }>({ state: file.hasFile ? "loading" : "none" });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const moduleRef = useRef<HTMLSelectElement>(null);
  const dirty = name.trim() !== file.name || moduleId !== (file.module_id ?? "") || deadlineId !== (file.deadline_id ?? "");

  useEffect(() => {
    if (!focusModule) return;
    const t = setTimeout(() => moduleRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [focusModule]);

  useEffect(() => {
    if (!file.hasFile) return;
    let live = true;
    resourcePreview(file.id).then((r) => live && setPreview(r.url ? { state: "ready", url: r.url } : { state: "none" }));
    return () => {
      live = false;
    };
  }, [file.id, file.hasFile]);

  const linkable = deadlines.filter((d) => !moduleId || d.module_id === moduleId || d.id === deadlineId);
  const isImage = file.mime?.startsWith("image/");
  const isPdf = file.mime === "application/pdf" || /\.pdf$/i.test(file.name);

  function save() {
    setError(null);
    start(async () => {
      const r = await updateResource(file.id, { name, module_id: moduleId || null, deadline_id: deadlineId || null });
      if ("error" in r) return setError(r.error);
      toast({ kind: "success", text: "Saved." });
      router.refresh();
    });
  }
  function brief() {
    setError(null);
    start(async () => {
      const r = await markAsBrief(file.id);
      if ("error" in r) return setError(r.error);
      toast({ kind: "success", text: r.deadlineId ? "Saved as the brief for that deadline." : "Saved as a brief." });
      onClose();
      router.refresh();
    });
  }
  function remove() {
    setError(null);
    start(async () => {
      const r = await deleteResource(file.id);
      if ("error" in r) return setError(r.error);
      toast({ kind: "success", text: `Deleted ${file.name}.` });
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={file.name}
      width={640}
      footer={
        confirmDelete ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-ink">Delete {file.name}? This also removes the stored file and can&apos;t be undone.</p>
            <div className="flex gap-3">
              <Button variant="danger" loading={pending} onClick={remove}>
                Delete
              </Button>
              <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={pending}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" loading={pending} disabled={!dirty || !name.trim()} onClick={save}>
              Save changes
            </Button>
            {file.is_draft ? (
              <ButtonLink href={`/resources/save?id=${file.id}`} variant="secondary">
                Finish saving
              </ButtonLink>
            ) : (
              <Button variant="secondary" disabled={pending || file.kind === "link"} onClick={brief}>
                Mark as brief
              </Button>
            )}
            <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={pending}>
              Delete
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <div className="text-[12px] text-muted">
          {[kindLabel(file), bytes(file.size), `Added ${dateLabel(file.created_at, tz)}`].filter(Boolean).join(" · ")}
        </div>

        <div className="overflow-hidden rounded-[18px] border-[1.25px] border-line bg-tint">
          {file.kind === "link" ? (
            <div className="flex flex-col items-start gap-3 p-5">
              <p className="break-all text-[13px] text-ink">{file.url}</p>
              {file.url ? (
                <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-bold text-ink underline underline-offset-2">
                  Open link <ExternalLink className="size-3.5" aria-hidden />
                </a>
              ) : null}
            </div>
          ) : file.kind === "note" ? (
            <p className="max-h-[260px] overflow-y-auto whitespace-pre-wrap p-5 text-[13px] leading-[20px] text-ink">{file.text || "This note is empty."}</p>
          ) : preview.state === "loading" ? (
            <div className="skeleton h-[220px]" aria-busy="true" aria-label="Loading preview" />
          ) : preview.state === "ready" && preview.url && isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.url} alt={file.name} className="max-h-[320px] w-full object-contain" />
          ) : preview.state === "ready" && preview.url && isPdf ? (
            <iframe src={preview.url} title={file.name} className="h-[320px] w-full" />
          ) : preview.state === "ready" && preview.url ? (
            <div className="flex flex-col items-start gap-2 p-5">
              <p className="text-[13px] text-muted">No preview for this file type.</p>
              <a href={preview.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-bold text-ink underline underline-offset-2">
                Open file <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          ) : (
            <p className="p-5 text-[13px] text-muted">The stored file couldn&apos;t be loaded. Close this and try again.</p>
          )}
        </div>

        {file.kind === "file" && file.text ? <p className="text-[12px] text-muted">Text found in this file: {file.text.length.toLocaleString()} characters, used for search.</p> : null}
        {file.kind === "file" && !file.text ? <p className="text-[12px] text-muted">No readable text was found, so search only matches the file name.</p> : null}

        <Field label="Name" htmlFor="res-name">
          <Input id="res-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Course" htmlFor="res-module">
            <Select id="res-module" ref={moduleRef} value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">No course</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Linked deadline" htmlFor="res-deadline">
            <Select id="res-deadline" value={deadlineId} onChange={(e) => setDeadlineId(e.target.value)}>
              <option value="">None</option>
              {linkable.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-[13px] font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
