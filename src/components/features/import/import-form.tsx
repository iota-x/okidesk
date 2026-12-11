"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, CalendarPlus, FileUp, Link2, Loader2 } from "lucide-react";
import { Button, ButtonLink, Field, Input, Row, SectionLabel, Textarea, cx } from "@/components/ui";
import { importFromFile, importFromText, importFromUrl, type ImportResult } from "@/app/(app)/calendar/import/actions";
import { InlineError } from "./inline-error";

const MAX = 4 * 1024 * 1024;

export function ImportForm() {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "file" | "text" | "url">(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [showUrl, setShowUrl] = useState(false);
  const [drag, setDrag] = useState(false);
  const [, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function done(r: ImportResult) {
    if ("error" in r) {
      setError(r.error);
      setBusy(null);
      return;
    }
    startTransition(() => router.push(`/calendar/import/${r.id}${r.via ? `?via=${r.via}` : ""}`));
  }

  async function run(kind: "file" | "text" | "url", fd: FormData) {
    setError(null);
    setBusy(kind);
    try {
      done(await (kind === "file" ? importFromFile(fd) : kind === "text" ? importFromText(fd) : importFromUrl(fd)));
    } catch {
      setError("Something went wrong on our side. Check your connection and try again.");
      setBusy(null);
    }
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX) {
      setError(`${file.name} is ${(file.size / 1048576).toFixed(1)} MB. Files up to 4 MB work here. Copy the dates section and paste it below instead.`);
      return;
    }
    const fd = new FormData();
    fd.set("file", file);
    void run("file", fd);
  }

  return (
    <div className="flex max-w-[728px] flex-col gap-6">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pickFile(e.dataTransfer.files?.[0]);
        }}
        className={cx(
          "relative flex h-[180px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[22px] border-[1.25px] border-dashed bg-tint text-center transition-colors duration-150 hover:bg-tint-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong",
          drag ? "border-accent-strong bg-tint-2" : "border-line",
          busy === "file" && "pointer-events-none opacity-80",
        )}
      >
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          accept=".pdf,.docx,.txt,.md,.ics,image/*"
          aria-label="Upload syllabus"
          disabled={busy !== null}
          onChange={(e) => {
            pickFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {busy === "file" ? <Loader2 className="size-6 animate-spin text-accent-ink" aria-hidden /> : <FileUp className="size-6 text-accent-ink" strokeWidth={1.75} aria-hidden />}
        <span className="text-[14px] font-bold text-ink">{busy === "file" ? "Reading your file and finding dates…" : "Upload syllabus (PDF or photo)"}</span>
        <span className="max-w-[420px] text-[12px] text-muted">{busy === "file" ? "This can take up to a minute for long documents." : "Drag a file here or click to choose. PDF, Word, photo, .ics or .txt, up to 4 MB."}</span>
      </label>

      {error ? <InlineError>{error}</InlineError> : null}

      <section aria-label="Paste text">
        <SectionLabel>Or paste text</SectionLabel>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData();
            fd.set("text", text);
            void run("text", fd);
          }}
          className="flex flex-col gap-3"
        >
          <Field label="Syllabus, email or message" htmlFor="paste" hint="We only pick out dates that are written in the text. You review every one before anything is added.">
            <Textarea id="paste" value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Essay 2 due 18 December 2026 at 5pm. Lab test on Monday 21 Dec 10:00." disabled={busy !== null} />
          </Field>
          <div>
            <Button type="submit" variant="primary" loading={busy === "text"} disabled={busy !== null || text.trim().length < 8}>
              {busy === "text" ? "Finding dates…" : "Find dates"}
            </Button>
          </div>
        </form>
      </section>

      <div className="flex flex-col gap-2">
        <Row icon={Link2} title="Import a calendar file or link" meta=".ics file or subscribe link" onClick={() => setShowUrl((v) => !v)} ariaLabel="Import a calendar link" />
        {showUrl ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData();
              fd.set("url", url);
              void run("url", fd);
            }}
            className="flex flex-col gap-3 rounded-[22px] border-[1.25px] border-line bg-surface p-5"
          >
            <Field label="Calendar link" htmlFor="ics-url" hint="A https:// or webcal:// address ending in .ics. To pick a file instead, use the upload box above.">
              <Input id="ics-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.edu/timetable.ics" disabled={busy !== null} autoFocus />
            </Field>
            <div>
              <Button type="submit" variant="primary" loading={busy === "url"} disabled={busy !== null || !url.trim()}>
                {busy === "url" ? "Fetching calendar…" : "Find events"}
              </Button>
            </div>
          </form>
        ) : null}
        <Row icon={CalendarCheck} title="Connect Google Calendar" meta="Keep it in sync with a private link" href="/calendar/connect-google" />
        <Row icon={CalendarPlus} title="Add events manually" meta="Title, date and time" href="/calendar/new" />
      </div>

      <div>
        <ButtonLink href="/calendar" variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </div>
  );
}
