"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, FolderOpen, Link2, Upload, X } from "lucide-react";
import { Button, Checkbox, ErrorState, Field, FloatingActions, Modal, Row, SectionLabel, Select, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { createClient } from "@/lib/supabase/client";
import { bytes } from "@/lib/format";
import { saveDraft } from "@/app/(app)/submit/actions";
import { SubmissionReminders } from "./reminders";

export type PickFile = { id: string; module_id: string | null; name: string; kind: "file" | "link" | "note"; size: number | null; is_draft: boolean };
export type PickDeadline = { id: string; title: string; module_id: string | null; dueLabel: string };

const MAX_BYTES = 25 * 1024 * 1024;

export function NewSubmissionForm({
  userId,
  modules,
  deadlines,
  briefs,
  files: initialFiles,
  initial,
}: {
  userId: string;
  modules: { id: string; name: string }[];
  deadlines: PickDeadline[];
  briefs: Record<string, { title: string }>;
  files: PickFile[];
  initial: { submissionId: string | null; deadlineId: string | null; fileIds: string[] };
}) {
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const initialDeadline = deadlines.find((d) => d.id === initial.deadlineId) ?? null;
  const [moduleId, setModuleId] = useState<string>(initialDeadline ? (initialDeadline.module_id ?? "none") : "");
  const [deadlineId, setDeadlineId] = useState<string>(initialDeadline?.id ?? "");
  const [pool, setPool] = useState<PickFile[]>(initialFiles);
  const [attachedIds, setAttachedIds] = useState<string[]>(initial.fileIds);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftPick, setDraftPick] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const moduleOptions = useMemo(() => {
    const opts = [...modules];
    if (deadlines.some((d) => !d.module_id)) opts.push({ id: "none", name: "No course" });
    return opts;
  }, [modules, deadlines]);
  const moduleDeadlines = deadlines.filter((d) => (moduleId === "none" ? !d.module_id : d.module_id === moduleId));
  const deadline = deadlines.find((d) => d.id === deadlineId) ?? null;
  const brief = deadline ? briefs[deadline.id] : null;
  const attached = attachedIds.map((id) => pool.find((f) => f.id === id)).filter((f): f is PickFile => Boolean(f));
  const moduleFiles = pool.filter((f) => f.kind !== "note" && (moduleId === "none" ? !f.module_id : f.module_id === moduleId));

  const problem = !deadlineId ? "Choose the assignment you are handing in." : attached.length === 0 ? "Attach at least one file, from Resources or from your device." : null;

  async function upload(file: File) {
    if (!deadline) return;
    if (file.size > MAX_BYTES) {
      setError(`${file.name} is ${bytes(file.size)}. Files can be up to 25 MB: compress it or split it, then upload again.`);
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const sb = createClient();
      const safe = file.name.replace(/[^\w.\- ]+/g, "_");
      const path = `${userId}/${crypto.randomUUID()}-${safe}`;
      const up = await sb.storage.from("okidesk").upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (up.error) throw new Error("upload");
      const ins = await sb
        .from("oki_files")
        .insert({ module_id: deadline.module_id, deadline_id: deadline.id, kind: "file", name: file.name, storage_path: path, mime: file.type || null, size: file.size, is_draft: false })
        .select("id,module_id,name,kind,size,is_draft")
        .single();
      if (ins.error || !ins.data) {
        await sb.storage.from("okidesk").remove([path]);
        throw new Error("insert");
      }
      const row = ins.data as PickFile;
      setPool((p) => [row, ...p]);
      setAttachedIds((a) => [...a, row.id]);
      toast({ kind: "success", text: `${file.name} attached.` });
    } catch {
      setError(`We couldn't upload ${file.name}. Check your connection and try again, or pick a file from Resources.`);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function next() {
    setTouched(true);
    if (problem) return;
    setSaving(true);
    setError(null);
    const r = await saveDraft({ id: initial.submissionId, deadlineId, fileIds: attachedIds });
    if ("error" in r) {
      setError(r.error);
      setSaving(false);
      return;
    }
    router.push(`/submit/${r.id}/destination`);
  }

  return (
    <div className="max-w-[540px]">
      <SubmissionReminders />
      <div className="flex flex-col gap-5">
        <Field label="Course" htmlFor="course">
          <Select
            id="course"
            value={moduleId}
            onChange={(e) => {
              setModuleId(e.target.value);
              setDeadlineId("");
            }}
          >
            <option value="">Select course</option>
            {moduleOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Assignment"
          htmlFor="assignment"
          error={touched && !deadlineId ? "Choose the assignment you are handing in." : null}
          hint={moduleId && moduleDeadlines.length === 0 ? "No open deadlines for this course. Add one in Calendar, then come back." : undefined}
        >
          <Select id="assignment" value={deadlineId} disabled={!moduleId || moduleDeadlines.length === 0} onChange={(e) => setDeadlineId(e.target.value)} aria-invalid={touched && !deadlineId ? true : undefined}>
            <option value="">Select assignment</option>
            {moduleDeadlines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} (due {d.dueLabel})
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <SectionLabel>Brief</SectionLabel>
          {brief && deadline ? (
            <Row icon={BookOpen} title={brief.title} meta="Open the brief to check what to include" href={`/briefs/${deadline.id}`} />
          ) : (
            <Row icon={BookOpen} title="No brief saved" meta={deadline ? "Add the brief to this assignment so you can check it before handing in" : "Choose an assignment to see its brief"} />
          )}
        </div>

        <div>
          <SectionLabel>File</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <Row
              icon={FolderOpen}
              title="From Resources"
              meta="Pick a saved file"
              onClick={() => {
                setDraftPick(attachedIds);
                setPickerOpen(true);
              }}
              className={!deadline ? "pointer-events-none opacity-50" : ""}
            />
            <Row
              icon={Upload}
              title={uploading ? "Uploading" : "From device"}
              meta="Upload a new file"
              onClick={() => fileInput.current?.click()}
              className={!deadline || uploading ? "pointer-events-none opacity-50" : ""}
            />
          </div>
          <input
            ref={fileInput}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload a file from your device"
            data-testid="device-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
            }}
          />
          {!deadline ? <p className="mt-2 text-[12px] text-muted">Choose an assignment first, then attach your file.</p> : null}
          {touched && deadline && attached.length === 0 ? (
            <p role="alert" className="mt-2 text-[12px] font-medium text-danger">
              Attach at least one file, from Resources or from your device.
            </p>
          ) : null}
          <ul className="mt-3 flex flex-col gap-2" aria-label="Attached files">
            {attached.map((f) => (
              <li key={f.id} className="flex min-h-12 items-center gap-3 rounded-full border-[1.25px] border-line bg-tint px-5 text-[13px] text-ink">
                {f.kind === "link" ? <Link2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden /> : <FileText className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />}
                <span className="min-w-0 flex-1 truncate font-bold">{f.name} attached</span>
                {f.size ? <span className="text-[12px] text-muted">{bytes(f.size)}</span> : null}
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setAttachedIds((a) => a.filter((x) => x !== f.id))} className="-mr-3 inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-tint-2">
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {error ? <ErrorState title="Couldn't continue" problem={error} fix="Fix this, then press Continue again." /> : null}
      </div>

      <FloatingActions>
        <Button variant="primary" size="md" loading={saving} onClick={next} className={cx("min-w-[164px]", problem && !touched && "opacity-90")}>
          Continue
        </Button>
      </FloatingActions>

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pick files from Resources"
        footer={
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              setAttachedIds(draftPick);
              setPickerOpen(false);
            }}
          >
            Attach {draftPick.length ? `${draftPick.length} file${draftPick.length > 1 ? "s" : ""}` : "selection"}
          </Button>
        }
      >
        {moduleFiles.length === 0 ? (
          <p className="pb-4 text-[13px] text-muted">No files are saved for this course yet. Close this and upload one from your device, or add it in Resources first.</p>
        ) : (
          <ul className="flex flex-col pb-2">
            {moduleFiles.map((f) => (
              <li key={f.id}>
                <Checkbox
                  checked={draftPick.includes(f.id)}
                  onChange={(on) => setDraftPick((p) => (on ? [...p, f.id] : p.filter((x) => x !== f.id)))}
                  label={
                    <span>
                      <span className="font-bold">{f.name}</span>
                      <span className="ml-2 text-[12px] text-muted">
                        {f.kind === "link" ? "Link" : bytes(f.size) || "File"}
                        {f.is_draft ? " · Draft" : ""}
                      </span>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
