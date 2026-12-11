"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Plus, Sparkles, Users } from "lucide-react";
import { Button, ButtonLink, Chip, Field, PageHeader, Select, StatusPill, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { JournalChatPanel } from "@/components/features/ai/journal-chat-panel";
import { BlockCard, BLOCK_ICONS } from "./blocks";
import { JournalComments } from "./journal-comments";
import { saveJournal } from "@/app/(app)/journals/actions";
import { BLOCK_TYPES, MOODS, isBlockEmpty, moveBlock, newBlock, type EditableBlockType } from "@/lib/journals";
import type { JournalBlock, JournalComment } from "@/lib/types";

type Role = "owner" | "editor" | "viewer";
type Doc = { title: string; blocks: JournalBlock[]; moduleId: string | null; deadlineId: string | null; mood: string | null };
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
  comments: JournalComment[];
  userId: string;
  tz: string;
};

export function JournalEditor(p: EditorProps) {
  const show = useToast();
  const isOwner = p.role === "owner";
  const editable = p.role !== "viewer";

  const [doc, setDoc] = useState<Doc>(p.initial);
  const docRef = useRef<Doc>(p.initial);
  const [status, setStatus] = useState<Status>("idle");
  const [aiOpen, setAiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusReq, setFocusReq] = useState<{ sels: string[]; n: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const focusN = useRef(0);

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
      res = await saveJournal(p.id, { title: d.title, content: d.blocks, ...(isOwner ? { module_id: d.moduleId, deadline_id: d.deadlineId, mood: d.mood } : {}) });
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

  const commit = (patch: Partial<Doc>) => {
    if (!editable) return;
    docRef.current = { ...docRef.current, ...patch };
    setDoc(docRef.current);
    rev.current += 1;
    setStatus("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), 800);
  };

  /* ---------- focus requests ---------- */
  const requestFocus = (...sels: string[]) => setFocusReq({ sels, n: ++focusN.current });
  useEffect(() => {
    if (!focusReq) return;
    for (const s of focusReq.sels) {
      const el = rootRef.current?.querySelector<HTMLElement>(s);
      if (el && !(el as HTMLButtonElement).disabled) {
        el.focus();
        break;
      }
    }
  }, [focusReq]);

  /* ---------- block operations ---------- */
  const setBlocks = (blocks: JournalBlock[]) => commit({ blocks });
  const addBlock = (type: EditableBlockType) => {
    const b = newBlock(type);
    setBlocks([...docRef.current.blocks, b]);
    setMenuOpen(false);
    requestFocus(`[data-field="${b.id}"]`);
  };
  const changeBlock = (b: JournalBlock) => setBlocks(docRef.current.blocks.map((x) => (x.id === b.id ? b : x)));
  const move = (id: string, dir: -1 | 1, from: "key" | "button") => {
    const list = docRef.current.blocks;
    const i = list.findIndex((b) => b.id === id);
    const next = moveBlock(list, i, dir);
    if (next === list) return;
    setBlocks(next);
    requestFocus(...(from === "key" ? [`[data-field="${id}"]`] : [`[data-move="${id}:${dir}"]`, `[data-move="${id}:${-dir}"]`]));
  };
  const remove = (id: string) => {
    const list = docRef.current.blocks;
    const i = list.findIndex((b) => b.id === id);
    if (i < 0) return;
    const gone = list[i];
    setBlocks(list.filter((b) => b.id !== id));
    if (!isBlockEmpty(gone))
      show({
        kind: "info",
        text: "Block deleted",
        action: {
          label: "Undo",
          onClick: () => {
            const cur = docRef.current.blocks;
            setBlocks([...cur.slice(0, i), gone, ...cur.slice(i)]);
          },
        },
      });
  };

  const { title, blocks } = doc;
  const statusText = status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Couldn't save — retrying" : status === "dirty" ? "Unsaved changes" : "";

  return (
    <div ref={rootRef}>
      <PageHeader
        back={{ href: "/journals", label: "Journals" }}
        title={
          editable ? (
            <input
              data-title
              aria-label="Entry title"
              value={title}
              maxLength={200}
              placeholder="Untitled entry"
              onChange={(e) => commit({ title: e.target.value })}
              className="-ml-2 w-[min(560px,100%)] rounded-[12px] bg-transparent px-2 text-[28px] font-bold leading-[34px] text-ink outline-none placeholder:text-muted hover:bg-tint-2 focus:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong/40"
            />
          ) : (
            title || "Untitled entry"
          )
        }
        actions={
          <>
            {p.visibility === "shared" ? (
              <StatusPill tone="accent">{isOwner ? (p.shareCount ? `Shared with ${p.shareCount}` : "Shared") : p.role === "editor" ? "Can edit" : "Can view"}</StatusPill>
            ) : (
              <StatusPill>Private</StatusPill>
            )}
            {isOwner ? (
              <ButtonLink href={`/journals/${p.id}/share`} variant="secondary" icon={Users} className="h-[42px] px-6">
                Share
              </ButtonLink>
            ) : null}
            <Button variant={aiOpen ? "primary" : "outline"} icon={Sparkles} aria-pressed={aiOpen} onClick={() => setAiOpen((v) => !v)} className="h-[42px]">
              Ask AI
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {/* meta */}
          {isOwner ? (
            <div className="mb-4 flex flex-wrap items-end gap-4">
              <Field label="Module" htmlFor="j-module" className="w-[240px]">
                <Select id="j-module" value={doc.moduleId ?? ""} onChange={(e) => commit({ moduleId: e.target.value || null })}>
                  <option value="">No module</option>
                  {p.modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Linked deadline" htmlFor="j-deadline" className="w-[240px]">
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
            </div>
          ) : (
            <p className="mb-4 flex items-center gap-2 text-[13px] text-muted">
              {p.role === "viewer" ? <Eye className="size-4" aria-hidden /> : <Users className="size-4" aria-hidden />}
              {p.role === "viewer" ? `You can view this entry. ${p.ownerName ?? "The owner"} can give you edit access.` : `You can edit this entry. Shared by ${p.ownerName ?? "a classmate"}.`}
            </p>
          )}
          <div className="mb-4 flex min-h-[44px] flex-wrap items-center justify-between gap-3">
            {isOwner ? (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mood">
                <span className="mr-1 text-[11px] font-bold text-ink/80">Mood</span>
                {MOODS.map((m) => (
                  <Chip key={m} selected={doc.mood === m} onClick={() => commit({ mood: doc.mood === m ? null : m })}>
                    {m}
                  </Chip>
                ))}
              </div>
            ) : (
              <span />
            )}
            <p role="status" aria-live="polite" className={cx("text-[12px] font-medium", status === "error" ? "text-danger" : "text-muted")}>
              {editable ? statusText : "View only"}
            </p>
          </div>

          {/* canvas */}
          <div
            aria-label="Entry content"
            className="min-h-[360px] rounded-[22px] border-[1.25px] border-line bg-[radial-gradient(circle,var(--line)_1px,transparent_1px)] bg-[length:22px_22px] p-6"
          >
            {blocks.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted">{editable ? "This entry is empty. Add a block to start." : "This entry is empty."}</p>
            ) : (
              <div className="flex flex-col gap-4">
                {blocks.map((b, i) => (
                  <BlockCard
                    key={b.id}
                    block={b}
                    index={i}
                    count={blocks.length}
                    editable={editable}
                    onChange={changeBlock}
                    onMove={(dir) => move(b.id, dir, document.activeElement?.hasAttribute("data-move") ? "button" : "key")}
                    onRemove={() => remove(b.id)}
                    onFocusBlock={(id) => requestFocus(`[data-field="${id}"]`)}
                  />
                ))}
              </div>
            )}
            {editable ? (
              <div className="relative mt-4">
                <Button variant="outline" size="sm" icon={Plus} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                  Add block
                </Button>
                {menuOpen ? <AddMenu onPick={addBlock} onClose={() => setMenuOpen(false)} /> : null}
              </div>
            ) : null}
          </div>

          <JournalComments journalId={p.id} initial={p.comments} userId={p.userId} tz={p.tz} />
        </div>

        {aiOpen ? (
          <div className="sticky top-12 h-[calc(100vh-96px)] shrink-0 [&>aside]:h-full">
            <JournalChatPanel journalId={p.id} onClose={() => setAiOpen(false)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AddMenu({ onPick, onClose }: { onPick: (t: EditableBlockType) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const items = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    items()[0]?.focus();
    const away = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest("[aria-haspopup=menu]")) onClose();
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [onClose]);
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Add block"
      onKeyDown={(e) => {
        const items = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
        const at = items.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(at + 1) % items.length]?.focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(at - 1 + items.length) % items.length]?.focus();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
      className="absolute left-0 top-full z-30 mt-2 w-[240px] rounded-[18px] border-[1.25px] border-line bg-surface p-1.5 shadow-pop"
    >
      {BLOCK_TYPES.map((t) => {
        const Icon = BLOCK_ICONS[t.type];
        return (
          <button
            key={t.type}
            type="button"
            role="menuitem"
            onClick={() => onPick(t.type)}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-[14px] px-3 text-left text-[13px] hover:bg-tint-2 focus-visible:bg-tint focus-visible:outline-none"
          >
            <Icon className="size-4 text-accent-ink" strokeWidth={1.75} aria-hidden />
            <span>
              <span className="block font-bold text-ink">{t.label}</span>
              <span className="block text-[12px] text-muted">{t.hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
