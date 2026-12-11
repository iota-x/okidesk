"use client";
import { useState, useTransition } from "react";
import { MessageSquare } from "lucide-react";
import { Button, Field, SectionLabel, Textarea } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { addComment, deleteComment } from "@/app/(app)/journals/actions";
import { dateLabel, timeLabel } from "@/lib/format";
import type { JournalComment } from "@/lib/types";

export function JournalComments({ journalId, initial, userId, tz }: { journalId: string; initial: JournalComment[]; userId: string; tz: string }) {
  const show = useToast();
  const [list, setList] = useState(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState<string | null>(null);

  const post = () => {
    if (!body.trim()) {
      setError("Write something before posting.");
      return;
    }
    setError(null);
    start(async () => {
      const res = await addComment(journalId, body);
      if ("error" in res) return setError(res.error);
      setList((l) => [...l, res.comment]);
      setBody("");
    });
  };
  const remove = (id: string) =>
    start(async () => {
      const res = await deleteComment(journalId, id);
      setConfirming(null);
      if ("error" in res) return show({ kind: "error", text: res.error });
      setList((l) => l.filter((c) => c.id !== id));
    });

  return (
    <section aria-labelledby="comments-h" className="mt-10 max-w-[680px]">
      <SectionLabel>
        <span id="comments-h">Comments ({list.length})</span>
      </SectionLabel>
      {list.length === 0 ? (
        <p className="mb-4 flex items-center gap-2 text-[13px] text-muted">
          <MessageSquare className="size-4" aria-hidden /> No comments yet. Start the conversation below.
        </p>
      ) : (
        <ul className="mb-4 flex flex-col gap-2">
          {list.map((c) => (
            <li key={c.id} className="rounded-[22px] border-[1.25px] border-line bg-surface px-5 py-3">
              <div className="flex items-center justify-between gap-3 text-[12px] text-muted">
                <span>
                  <span className="font-bold text-ink">{c.user_id === userId ? "You" : c.author_name || "Someone"}</span> · {dateLabel(c.created_at, tz)}, {timeLabel(c.created_at, tz)}
                </span>
                {c.user_id === userId ? (
                  confirming === c.id ? (
                    <span className="flex items-center gap-1">
                      Delete this comment?
                      <Button size="sm" variant="danger" onClick={() => remove(c.id)} loading={pending}>
                        Delete
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                        Keep
                      </Button>
                    </span>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(c.id)} aria-label={`Delete your comment from ${dateLabel(c.created_at, tz)}`}>
                      Delete
                    </Button>
                  )
                ) : null}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[14px] leading-[22px] text-ink">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      <Field label="Add a comment" htmlFor="j-comment" error={error}>
        <Textarea
          id="j-comment"
          value={body}
          maxLength={2000}
          placeholder="Write a comment"
          aria-invalid={error ? true : undefined}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              post();
            }
          }}
          className="min-h-[88px]"
        />
      </Field>
      <div className="mt-3">
        <Button variant="secondary" onClick={post} loading={pending && confirming === null}>
          Post comment
        </Button>
      </div>
    </section>
  );
}
