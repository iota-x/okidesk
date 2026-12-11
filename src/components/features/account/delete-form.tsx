"use client";
import { useActionState, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button, ButtonLink, Field, FloatingActions, Input } from "@/components/ui";
import { deleteAccount } from "@/app/(app)/settings/delete/actions";

const REMOVED = [
  "Your calendar, deadlines and course briefs",
  "Your journals, comments and shares",
  "Submission history and saved copies",
  "Uploaded files, saved resources and AI chat history",
];

export function DeleteForm({ guest }: { guest: boolean }) {
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  const [text, setText] = useState("");
  return (
    <form action={action} className="max-w-[540px]" noValidate>
      <div className="mb-6 flex items-center gap-4">
        <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-full border-[1.25px] border-danger/40 bg-danger-tint text-danger">
          <AlertTriangle className="size-7" strokeWidth={1.75} aria-hidden />
        </span>
        <div>
          <h2 className="text-[20px] font-bold leading-[26px] text-ink">Delete your account?</h2>
          <p className="text-[13px] text-muted">This permanently removes:</p>
        </div>
      </div>
      <ul className="mb-6 flex flex-col gap-2">
        {REMOVED.map((r) => (
          <li key={r} className="flex min-h-[44px] items-center justify-center rounded-full bg-tint px-4 text-[13px] text-ink">
            {r}
          </li>
        ))}
      </ul>
      {guest ? <p className="mb-4 text-[13px] text-muted">This is a guest account. Your sample term goes with it.</p> : null}
      <Field label="Type DELETE to confirm" htmlFor="confirm" error={state?.error}>
        <Input id="confirm" name="confirm" value={text} onChange={(e) => setText(e.target.value)} placeholder="DELETE" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={!!state?.error} />
      </Field>
      <p className="mt-3 text-[13px] font-bold text-ink">This cannot be undone.</p>
      <FloatingActions>
        <ButtonLink href="/profile" variant="secondary" className="min-w-[164px]">
          Keep my account
        </ButtonLink>
        <Button type="submit" variant="danger" loading={pending} disabled={text.trim() !== "DELETE"} className="min-w-[164px]">
          Delete my account
        </Button>
      </FloatingActions>
    </form>
  );
}
