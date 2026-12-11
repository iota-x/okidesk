"use client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, CornerUpLeft, Trash2, X } from "lucide-react";
import { Button, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { addComment, deleteComment, listComments } from "@/app/(app)/journals/actions";
import { extractMentions, mentionCandidates } from "@/lib/journals";
import type { JournalComment } from "@/lib/types";

const seenKey = (id: string) => `okidesk:journal-chat-seen:${id}`;
const POLL_OPEN = 5000;
const POLL_CLOSED = 20000;

/** Polling + unread state for the chat. Lives in the editor so the header badge works while the panel is shut. */
export function useJournalChat(journalId: string, initial: JournalComment[], userId: string, open: boolean) {
  const [comments, setComments] = useState(initial);
  const [seen, setSeen] = useState<string | null>(null); // ISO timestamp of the newest message the student has seen
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // localStorage only exists in the browser, so it is read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeen(window.localStorage.getItem(seenKey(journalId)) ?? "");
    setLoaded(true);
  }, [journalId]);

  const refresh = useCallback(async () => {
    const res = await listComments(journalId).catch(() => null);
    if (!res || "error" in res) return;
    setComments((cur) => {
      const same = cur.length === res.comments.length && cur.every((c, i) => c.id === res.comments[i].id);
      return same ? cur : res.comments;
    });
  }, [journalId]);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, open ? POLL_OPEN : POLL_CLOSED);
    return () => clearInterval(t);
  }, [open, refresh]);

  const newest = comments.at(-1)?.created_at ?? "";
  useEffect(() => {
    if (!open || !loaded || !newest) return;
    window.localStorage.setItem(seenKey(journalId), newest);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeen(newest);
  }, [open, loaded, newest, journalId]);

  const unread = loaded ? comments.filter((c) => c.user_id !== userId && c.created_at > (seen ?? "")).length : 0;
  return { comments, setComments, unread, refresh };
}

type Chat = ReturnType<typeof useJournalChat>;

export function JournalChat({
  journalId,
  chat,
  userId,
  me,
  people,
  onClose,
}: {
  journalId: string;
  chat: Chat;
  userId: string;
  /** Your display name, so you are not offered as a mention. */
  me: string;
  /** Names of the owner and invitees, for @mentions. */
  people: string[];
  onClose: () => void;
}) {
  const show = useToast();
  const { comments, setComments, refresh } = chat;
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<JournalComment | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const candidates = useMemo(() => mentionCandidates([...people, ...comments.map((c) => c.author_name)], me), [people, comments, me]);
  const byId = useMemo(() => new Map(comments.map((c) => [c.id, c])), [comments]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [comments.length]);

  // Chips show while the last word being typed starts with @.
  const partial = /(?:^|\s)@([^\s@]*)$/.exec(text);
  const chips = partial ? candidates.filter((n) => n.toLowerCase().startsWith(partial[1].toLowerCase())) : [];

  const insertMention = (name: string) => {
    setText((t) => t.replace(/(^|\s)@[^\s@]*$/, `$1@${name} `));
    inputRef.current?.focus();
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const res = await addComment(journalId, body, { replyTo: replyTo?.id ?? null, mentions: extractMentions(body, candidates) }).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." }));
    setSending(false);
    if ("error" in res) return setError(res.error);
    setComments((l) => (l.some((c) => c.id === res.comment.id) ? l : [...l, res.comment]));
    setText("");
    setReplyTo(null);
    inputRef.current?.focus();
  };

  const remove = async (c: JournalComment) => {
    const res = await deleteComment(journalId, c.id);
    if ("error" in res) return show({ kind: "error", text: res.error });
    setComments((l) => l.filter((x) => x.id !== c.id));
    if (replyTo?.id === c.id) setReplyTo(null);
    void refresh();
  };

  return (
    <aside aria-label="Journal chat" className="flex h-full w-[360px] shrink-0 flex-col rounded-[22px] border-[1.25px] border-line bg-surface">
      <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
        <div>
          <h2 className="text-[16px] font-bold leading-6 text-ink">Journal chat</h2>
          <p className="text-[11px] text-muted">Saved in this journal only</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Collapse journal chat" className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong">
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </header>

      <div role="log" aria-live="polite" aria-label="Messages" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3">
        {comments.length === 0 ? <p className="my-auto text-center text-[13px] text-muted">No messages yet. Say something to your collaborators.</p> : null}
        {comments.map((c) => {
          const mine = c.user_id === userId;
          const parent = c.reply_to ? byId.get(c.reply_to) : null;
          return (
            <div key={c.id} className={cx("group flex flex-col gap-1", mine ? "items-end pl-8" : "items-start pr-8")}>
              {c.reply_to ? (
                <p className="flex max-w-full items-center gap-1 px-3 text-[11px] text-muted">
                  <CornerUpLeft className="size-3 shrink-0" aria-hidden />
                  <span className="truncate">{parent ? `${parent.user_id === userId ? "You" : (parent.author_name ?? "Someone")}: ${parent.body}` : "Deleted message"}</span>
                </p>
              ) : null}
              <div className="flex max-w-full items-center gap-1">
                {mine ? (
                  <button
                    type="button"
                    onClick={() => void remove(c)}
                    aria-label="Delete your message"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted opacity-0 hover:bg-danger-tint hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo(c);
                    inputRef.current?.focus();
                  }}
                  aria-label={`Reply to ${mine ? "your" : (c.author_name ?? "this")} message`}
                  className={cx(
                    "min-w-0 rounded-[22px] border-[1.25px] px-4 py-2.5 text-left text-[13px] leading-[19px] text-ink hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-accent-strong",
                    mine ? "border-accent-line bg-accent" : "border-line bg-tint",
                  )}
                >
                  <span className="font-medium">{mine ? "You" : (c.author_name ?? "Someone")}: </span>
                  <Body body={c.body} mentions={c.mentions} />
                </button>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="px-5 pb-5 pt-2">
        {replyTo ? (
          <div className="mb-2 flex items-start gap-2 rounded-[22px] border-[1.25px] border-line bg-tint px-4 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold text-muted">Replying to {replyTo.user_id === userId ? "yourself" : (replyTo.author_name ?? "Someone")}</p>
              <p className="truncate text-[13px] text-ink">{replyTo.body}</p>
            </div>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="-mr-2 -mt-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tint-2">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
        {chips.length ? (
          <div role="group" aria-label="Mention someone" className="mb-2 flex flex-wrap gap-2">
            {chips.slice(0, 6).map((n) => (
              <button
                key={n}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertMention(n)}
                className="inline-flex h-8 items-center rounded-full border-[1.25px] border-line bg-surface px-3 text-[12px] font-medium text-ink hover:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong"
              >
                @{n}
              </button>
            ))}
          </div>
        ) : null}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex items-center gap-2"
        >
          <input
            ref={inputRef}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            aria-label="Message"
            aria-invalid={error ? true : undefined}
            placeholder="Message, use @"
            className="h-11 min-w-0 flex-1 rounded-full border-[1.25px] border-line bg-surface px-4 text-[13px] text-ink outline-none placeholder:text-muted focus-visible:border-accent-strong"
          />
          <Button type="submit" variant="primary" size="md" loading={sending} disabled={!text.trim()}>
            Send
          </Button>
        </form>
        {error ? (
          <p role="alert" className="mt-2 px-2 text-[12px] text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

/** Message text with @mentions of known names in bold. */
function Body({ body, mentions }: { body: string; mentions: string[] }) {
  if (!mentions?.length) return <>{body}</>;
  const esc = mentions.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = body.split(new RegExp(`(@(?:${esc.join("|")}))(?![\\p{L}\\p{N}_])`, "giu"));
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <b key={i} className="font-bold">
            {p}
          </b>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
