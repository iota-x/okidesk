"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, SlidersHorizontal } from "lucide-react";
import { ButtonLink, Chip, Field, PageHeader, Select, StatusPill, Toggle, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { JournalCanvasView, type PickableFile } from "./journal-canvas";
import { JournalChat, useJournalChat } from "./journal-chat";
import { saveJournal, setVisibility } from "@/app/(app)/journals/actions";
import { MOODS } from "@/lib/journals";
import type { JournalCanvas, JournalComment } from "@/lib/types";

type Role = "owner" | "editor" | "viewer";
type Doc = { title: string; canvas: JournalCanvas; moduleId: string | null; deadlineId: string | null; mood: string | null };
type Status = "idle" | "dirty" | "saving" | "saved" | "error";

export type EditorProps = {
  id: string;
  role: Role;
  initial: Doc;
  visibility: "private" | "shared";
  ownerName: string | null;
  shareCount: number;
  modules: { id: string; name: string }[];
  deadlines: { id: string; title: string; done: boolean }[];
  files: PickableFile[];
  comments: JournalComment[];
  people: string[];
  userId: string;
  userName: string;
};

export function JournalEditor(p: EditorProps) {
  const show = useToast();
  const isOwner = p.role === "owner";
  const editable = p.role !== "viewer";

  const [doc, setDoc] = useState<Doc>(p.initial);
  const docRef = useRef<Doc>(p.initial);
  const [status, setStatus] = useState<Status>("idle");
  const [shared, setShared] = useState(p.visibility === "shared");
  const [togglePending, setTogglePending] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const chat = useJournalChat(p.id, p.comments, p.userId, chatOpen);

  /* ---------- autosave (debounced 800ms) ---------- */
  const rev = useRef(0);
  const savedRev = useRef(0);
  const inflight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const flush = useCallback(async () => {
    if (inflight.current || rev.current === savedRev.current) return;
    const mine = rev.current;
    const d = docRef.current;
    inflight.current = true;
    setStatus("saving");
    let res: Awaited<ReturnType<typeof saveJournal>>;
    try {
      res = await saveJournal(p.id, { title: d.title, content: d.canvas, ...(isOwner ? { module_id: d.moduleId, deadline_id: d.deadlineId, mood: d.mood } : {}) });
    } catch {
      res = { error: "Couldn't reach the server." };
    }
    inflight.current = false;
    if ("error" in res) {
      setStatus("error");
      timer.current = setTimeout(() => void flushRef.current(), 4000);
      return;
    }
    savedRev.current = mine;
    if (rev.current !== mine) {
      setStatus("dirty");
      timer.current = setTimeout(() => void flushRef.current(), 800);
    } else setStatus("saved");
  }, [p.id, isOwner]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Save anything pending when leaving the page inside the app; warn when closing the tab.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (rev.current !== savedRev.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearTimeout(timer.current);
      if (rev.current !== savedRev.current) void flushRef.current();
    };
  }, []);

  const commit = useCallback(
    (patch: Partial<Doc>) => {
      if (!editable) return;
      docRef.current = { ...docRef.current, ...patch };
      setDoc(docRef.current);
      rev.current += 1;
      setStatus("dirty");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flushRef.current(), 800);
    },
    [editable],
  );
  const updateCanvas = useCallback((fn: (c: JournalCanvas) => JournalCanvas) => commit({ canvas: fn(docRef.current.canvas) }), [commit]);

  // Details popover: close on outside click / Escape.
  useEffect(() => {
    if (!detailsOpen) return;
    const away = (e: MouseEvent) => {
      if (!detailsRef.current?.contains(e.target as Node)) setDetailsOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDetailsOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [detailsOpen]);

  const togglePrivate = async (priv: boolean) => {
    const was = shared;
    setShared(!priv);
    setTogglePending(true);
    const res = await setVisibility(p.id, !priv).catch(() => ({ error: "Couldn't reach the server. Try again." }));
    setTogglePending(false);
    if ("error" in res) {
      setShared(was);
      return show({ kind: "error", text: res.error });
    }
    show({ kind: "info", text: priv ? "Entry is private again" : p.shareCount ? "Entry is shared with your invitees" : "Entry is shared. Use Share to invite classmates" });
  };

  const statusText = status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Couldn't save, retrying" : status === "dirty" ? "Unsaved changes" : "";

  return (
    <div className="-mb-28">
      <PageHeader
        back={{ href: "/journals", label: "Journals" }}
        title={
          editable ? (
            <input
              data-title
              aria-label="Entry title"
              value={doc.title}
              maxLength={200}
              placeholder="Untitled entry"
              onChange={(e) => commit({ title: e.target.value })}
              className="-ml-2 w-[min(520px,100%)] rounded-[12px] bg-transparent px-2 text-[28px] font-bold leading-[34px] text-ink outline-none placeholder:text-muted hover:bg-tint-2 focus:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong/40"
            />
          ) : (
            doc.title || "Untitled entry"
          )
        }
        actions={
          <>
            {isOwner ? (
              <>
                <span className="flex items-center gap-3 text-[12px] font-bold text-ink">
                  Private entry
                  <Toggle checked={!shared} onChange={(v) => void togglePrivate(v)} label="Private entry" loading={togglePending} />
                </span>
                <ButtonLink href={`/journals/${p.id}/share`} variant="secondary" className="h-[42px] min-w-[164px] px-6">
                  Share
                </ButtonLink>
              </>
            ) : (
              <StatusPill tone="accent">
                {p.role === "editor" ? "Can edit" : "Can view"}
                {p.ownerName ? ` · ${p.ownerName}` : ""}
              </StatusPill>
            )}
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              aria-expanded={chatOpen}
              aria-label={chat.unread ? `Journal chat, ${chat.unread} unread` : "Journal chat"}
              className={cx(
                "relative inline-flex size-[42px] items-center justify-center rounded-full border-[1.25px] border-accent-strong text-accent-ink transition-colors hover:bg-tint-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong",
                chatOpen ? "border-accent-line bg-accent text-ink" : "bg-surface",
              )}
            >
              <MessageSquare className="size-[18px]" strokeWidth={1.75} aria-hidden />
              {chat.unread > 0 && !chatOpen ? (
                <span aria-hidden className="absolute -right-1 -top-1 inline-flex size-[18px] items-center justify-center rounded-full border border-accent-line bg-accent text-[10px] font-bold text-ink">
                  {chat.unread > 9 ? "9+" : chat.unread}
                </span>
              ) : null}
            </button>
          </>
        }
      />

      <div className="flex h-[calc(100vh-232px)] min-h-[440px] gap-6">
        <div className="relative min-w-0 flex-1">
          <JournalCanvasView canvas={doc.canvas} editable={editable} author={p.userName} files={p.files} update={updateCanvas} />

          {/* details + save status, floated over the canvas corner */}
          <div ref={detailsRef} className="absolute right-4 top-4 z-20 flex items-center gap-2">
            <p role="status" aria-live="polite" className={cx("text-[12px] font-medium", status === "error" ? "text-danger" : "text-muted")}>
              {editable ? statusText : "View only"}
            </p>
            <button
              type="button"
              aria-expanded={detailsOpen}
              aria-haspopup="dialog"
              onClick={() => setDetailsOpen((v) => !v)}
              className="inline-flex h-10 items-center gap-2 rounded-full border-[1.25px] border-line bg-surface px-4 text-[13px] font-bold text-ink hover:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong"
            >
              <SlidersHorizontal className="size-4" aria-hidden /> Details
            </button>
            {detailsOpen ? (
              <div role="dialog" aria-label="Entry details" className="absolute right-0 top-full mt-2 flex w-[320px] flex-col gap-4 rounded-[22px] border-[1.25px] border-line bg-surface p-5 shadow-pop">
                {isOwner ? (
                  <>
                    <Field label="Module" htmlFor="j-module">
                      <Select id="j-module" value={doc.moduleId ?? ""} onChange={(e) => commit({ moduleId: e.target.value || null })}>
                        <option value="">No module</option>
                        {p.modules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Linked deadline" htmlFor="j-deadline">
                      <Select id="j-deadline" value={doc.deadlineId ?? ""} onChange={(e) => commit({ deadlineId: e.target.value || null })}>
                        <option value="">No deadline</option>
                        {p.deadlines.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                            {d.done ? " (done)" : ""}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <div role="group" aria-label="Mood">
                      <p className="mb-2 text-[11px] font-bold text-ink/80">Mood</p>
                      <div className="flex flex-wrap gap-2">
                        {MOODS.map((m) => (
                          <Chip key={m} selected={doc.mood === m} onClick={() => commit({ mood: doc.mood === m ? null : m })}>
                            {m}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-[13px] text-muted">
                    {p.role === "viewer"
                      ? `You can view this entry. ${p.ownerName ?? "The owner"} can give you edit access.`
                      : `You can edit this entry. Shared by ${p.ownerName ?? "a classmate"}.`}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {chatOpen ? <JournalChat journalId={p.id} chat={chat} userId={p.userId} me={p.userName} people={p.people} onClose={() => setChatOpen(false)} /> : null}
      </div>
    </div>
  );
}
