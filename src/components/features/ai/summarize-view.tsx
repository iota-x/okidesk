"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FileText, MessageSquare } from "lucide-react";
import { Button, EmptyState, ErrorState, Field, Segmented, Select, Textarea } from "@/components/ui";
import type { Message } from "@/lib/types";
import { UnsavedNote, useSaveHistory } from "./history-context";
import { ChatErrorBlock } from "./chat-panel";
import { MessageView, Typing } from "./message-view";
import { ModeChips } from "./mode-chips";
import { PanelFrame } from "./panel-frame";
import type { ChatError } from "./use-chat";

type Kind = "brief" | "file" | "text";
export type BriefOption = { id: string; title: string };
export type FileOption = { id: string; name: string };

/** Figma 31: summary + step-by-step plan, with a button to save the plan to the brief. */
export function SummarizeView({ briefs, files, filesOn, initial, aiReady }: { briefs: BriefOption[]; files: FileOption[]; filesOn: boolean; initial: { kind: Kind; id: string } | null; aiReady: boolean }) {
  const saveHistory = useSaveHistory();
  const [kind, setKind] = useState<Kind>(initial?.kind ?? (briefs.length ? "brief" : filesOn && files.length ? "file" : "text"));
  const [briefId, setBriefId] = useState(initial?.kind === "brief" ? initial.id : (briefs[0]?.id ?? ""));
  const [fileId, setFileId] = useState(initial?.kind === "file" ? initial.id : (files[0]?.id ?? ""));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const [result, setResult] = useState<{ threadId: string | null; message: Message } | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  async function run(k: Kind = kind, id?: string) {
    const payload = k === "brief" ? { brief: id ?? briefId } : k === "file" ? { file: id ?? fileId } : { text };
    setBusy(true);
    setError(null);
    setResult(null);
    const c = new AbortController();
    ctrl.current = c;
    try {
      const res = await fetch("/api/ai/summarize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: c.signal });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.messages) {
        setError({ message: data?.error ?? "The assistant is busy right now (the AI service is overloaded). Try again in a minute. Your data is unchanged.", code: data?.code ?? "ai_down" });
        return;
      }
      setResult({ threadId: data.threadId, message: (data.messages as Message[])[1] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError({ message: "Could not reach the assistant. Check your connection and try again.", code: "network" });
    } finally {
      setBusy(false);
    }
  }

  // Arriving with ?brief= or ?file= means "summarise this now".
  const started = useRef(false);
  useEffect(() => {
    if (initial && !started.current && aiReady) {
      started.current = true;
      void run(initial.kind, initial.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canRun = kind === "brief" ? Boolean(briefId) : kind === "file" ? Boolean(fileId) && filesOn : text.trim().length >= 20;
  const options: { value: Kind; label: string }[] = [
    { value: "brief", label: "Brief" },
    { value: "file", label: "File" },
    { value: "text", label: "Paste text" },
  ];

  return (
    <PanelFrame>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" aria-live="polite">
        <div className="flex flex-col gap-5">
          {!aiReady ? <ErrorState problem="The assistant is not set up on this server (no Gemini API key)." fix="Ask the person who runs Okidesk to add GEMINI_API_KEY, then reload." /> : null}
          <div className="flex max-w-[620px] flex-col gap-4 rounded-[18px] border-[1.25px] border-line bg-tint-2 p-4">
            <Segmented label="What to summarise" options={options} value={kind} onChange={setKind} />
            {kind === "brief" ? (
              briefs.length ? (
                <Field label="Brief" htmlFor="sum-brief">
                  <Select id="sum-brief" value={briefId} onChange={(e) => setBriefId(e.target.value)}>
                    {briefs.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <EmptyState icon={FileText} title="No briefs yet" body="Open a deadline and add its brief, or switch to Paste text." />
              )
            ) : kind === "file" ? (
              !filesOn ? (
                <EmptyState icon={FileText} title="The assistant cannot read your files" body="Turn on “Use my files” in AI settings, or paste the text instead." action={<Link href="/ai/settings" className="text-[13px] font-bold text-accent-ink underline">Open AI settings</Link>} />
              ) : files.length ? (
                <Field label="File or note" htmlFor="sum-file" hint="Only files with saved text can be summarised.">
                  <Select id="sum-file" value={fileId} onChange={(e) => setFileId(e.target.value)}>
                    {files.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <EmptyState icon={FileText} title="No files with text yet" body="Save a note in Resources, or paste the text instead." />
              )
            ) : (
              <Field label="Text" htmlFor="sum-text" hint="At least a few sentences. Up to 30,000 characters.">
                <Textarea id="sum-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste an assignment brief, lecture notes or an email" className="min-h-[140px]" />
              </Field>
            )}
            <div className="flex gap-3">
              <Button variant="primary" loading={busy} disabled={!canRun || !aiReady} onClick={() => void run()}>
                {busy ? "Summarising" : "Summarise"}
              </Button>
              {busy ? (
                <Button variant="outline" onClick={() => ctrl.current?.abort()}>
                  Stop
                </Button>
              ) : null}
            </div>
          </div>

          {busy ? <Typing /> : null}
          {error ? <ChatErrorBlock error={error} onRetry={() => void run()} /> : null}
          {result ? (
            <div className="flex flex-col gap-3">
              <MessageView m={result.message} />
              {result.threadId ? <Link href={`/ai/${result.threadId}`} className="ml-[40px] inline-flex min-h-[44px] items-center gap-2 text-[13px] font-bold text-accent-ink hover:underline">
                <MessageSquare className="size-4" aria-hidden /> Ask follow-up questions in chat
              </Link> : null}
            </div>
          ) : null}
        </div>
      </div>
      <footer className="flex flex-col gap-3 px-5 pb-5">
        {!saveHistory ? <UnsavedNote /> : null}
        <ModeChips active="summarize" />
      </footer>
    </PanelFrame>
  );
}
