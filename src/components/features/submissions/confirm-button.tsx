"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink, ErrorState, FloatingActions } from "@/components/ui";
import { confirmSubmission } from "@/app/(app)/submit/actions";
import { SubmissionReminders } from "./reminders";

export function ConfirmBar({ id, blocked, handInNow }: { id: string; blocked: string | null; handInNow: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setLoading(true);
    setError(null);
    const r = await confirmSubmission(id);
    if ("error" in r) {
      setError(r.error);
      setLoading(false);
      return;
    }
    router.push(`/submit/${id}/${r.next}`);
  }
  return (
    <>
      <SubmissionReminders />
      {error ? (
        <div className="mt-4 max-w-[540px]">
          <ErrorState title="Couldn't confirm" problem={error} fix="Fix it using the Edit links above, then confirm again." />
        </div>
      ) : null}
      <FloatingActions>
        <ButtonLink href="/submit/history" variant="secondary">
          Save for later
        </ButtonLink>
        <Button variant="primary" onClick={go} loading={loading} disabled={Boolean(blocked)} title={blocked ?? undefined} className="min-w-[120px]">
          {handInNow ? "Confirm and hand in" : "Confirm"}
        </Button>
      </FloatingActions>
    </>
  );
}
