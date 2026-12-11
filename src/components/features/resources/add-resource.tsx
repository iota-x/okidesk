"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import { Button, ButtonLink, Field, Input, Segmented, Select, Textarea, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { createClient } from "@/lib/supabase/client";
import { safeName, MAX_UPLOAD_BYTES } from "@/lib/import/safe-name";
import { bytes } from "@/lib/format";
import { createFileResource, createLinkResource, createNoteResource } from "@/app/(app)/resources/actions";
import type { DeadlineOpt, ModuleOpt } from "./shared";

type Mode = "file" | "link" | "note";

export function AddResource({ userId, modules, deadlines, moduleId, deadlineId, initialMode = "file" }: { userId: string; modules: ModuleOpt[]; deadlines: DeadlineOpt[]; moduleId: string; deadlineId: string; initialMode?: Mode }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [module, setModule] = useState(moduleId);
  const [deadline, setDeadline] = useState(deadlineId);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const linkable = deadlines.filter((d) => !module || d.module_id === module || d.id === deadline);

  function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    if (f.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      return setError(`${f.name} is ${bytes(f.size)}. Files up to 25 MB can be uploaded. Compress it or upload a smaller one.`);
    }
    setFile(f);
    if (!name) setName(f.name);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const target = { module_id: module || null, deadline_id: deadline || null };
      let r;
      if (mode === "file") {
        if (!file) return setError("Choose a file first.");
        const path = `${userId}/${crypto.randomUUID()}-${safeName(file.name)}`;
        const { error: upErr } = await createClient().storage.from("okidesk").upload(path, file, { contentType: file.type || undefined });
        if (upErr) return setError("The upload didn't go through. Check your connection and try again.");
        r = await createFileResource({ path, name: name.trim() || file.name, mime: file.type, size: file.size, ...target });
      } else if (mode === "link") {
        r = await createLinkResource({ url, name, ...target });
      } else {
        r = await createNoteResource({ name, body, ...target });
      }
      if ("error" in r) return setError(r.error);
      toast({ kind: "success", text: mode === "file" ? "File saved." : mode === "link" ? "Link saved." : "Note saved." });
      router.push(deadline ? `/briefs/${deadline}` : module ? `/resources?module=${module}` : "/resources");
    } catch {
      setError("Something went wrong on our side. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-[728px] flex-col gap-5">
      <Segmented
        label="What you are adding"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
        options={[
          { value: "file", label: "Upload file" },
          { value: "link", label: "Paste link" },
          { value: "note", label: "Write note" },
        ]}
      />

      {mode === "file" ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cx(
            "flex h-[160px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[22px] border-[1.25px] border-dashed bg-tint text-center transition-colors hover:bg-tint-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong",
            drag ? "border-accent-strong bg-tint-2" : "border-line",
            busy && "pointer-events-none opacity-80",
          )}
        >
          <input ref={inputRef} type="file" className="sr-only" aria-label="Choose a file" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
          {busy ? <Loader2 className="size-6 animate-spin text-accent-ink" aria-hidden /> : <FileUp className="size-6 text-accent-ink" strokeWidth={1.75} aria-hidden />}
          <span className="text-[14px] font-bold text-ink">{busy ? "Uploading…" : file ? file.name : "Choose a file or drag it here"}</span>
          <span className="text-[12px] text-muted">{file ? bytes(file.size) : "PDF, Word, image or text. Up to 25 MB."}</span>
        </label>
      ) : null}

      {mode === "link" ? (
        <Field label="Link" htmlFor="res-url" hint="Drive, a web page, any address. It opens in a new tab.">
          <Input id="res-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" disabled={busy} autoFocus />
        </Field>
      ) : null}

      {mode === "note" ? (
        <Field label="Note" htmlFor="res-body">
          <Textarea id="res-body" value={body} onChange={(e) => setBody(e.target.value)} rows={7} placeholder="Paste or write anything you want to find later." disabled={busy} autoFocus />
        </Field>
      ) : null}

      <Field label={mode === "file" ? "Name (optional)" : mode === "link" ? "Name (optional)" : "Title (optional)"} htmlFor="res-name">
        <Input id="res-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} disabled={busy} placeholder={mode === "link" ? "Defaults to the website" : mode === "note" ? "Defaults to the first line" : ""} />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Course" htmlFor="res-mod">
          <Select id="res-mod" value={module} onChange={(e) => setModule(e.target.value)} disabled={busy}>
            <option value="">No course</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Linked deadline" htmlFor="res-dl">
          <Select id="res-dl" value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={busy}>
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
        <p role="alert" className="rounded-[18px] border-[1.25px] border-danger/30 bg-danger-tint px-4 py-3 text-[13px] text-ink">
          {error}
        </p>
      ) : null}

      <div className="flex gap-3">
        <Button type="submit" variant="primary" loading={busy} disabled={busy || (mode === "file" ? !file : mode === "link" ? !url.trim() : !body.trim())}>
          {mode === "file" ? "Upload" : "Save"}
        </Button>
        <ButtonLink href="/resources" variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
