"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ButtonLink, ErrorState } from "@/components/ui";
import { createJournalAndOpen } from "@/app/(app)/journals/actions";

/** Creates one untitled entry on mount, then the server action redirects to the editor. */
export function AutoCreate({ module, deadline }: { module: string | null; deadline: string | null }) {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    createJournalAndOpen({ module, deadline })
      .then((res) => {
        if (res?.error) setError(res.error);
      })
      .catch((e: unknown) => {
        // A redirect from the action can surface as a rejection with a NEXT_REDIRECT digest; Next handles navigation.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) return;
        setError("Couldn't create the entry. Check your connection and try again.");
      });
  }, [module, deadline]);

  if (error)
    return (
      <div className="max-w-[560px] pt-5">
        <ErrorState problem={error} fix="Go back to your journals and press New entry again." />
        <div className="mt-4">
          <ButtonLink href="/journals" variant="outline">
            Back to journals
          </ButtonLink>
        </div>
      </div>
    );
  return (
    <div role="status" className="flex items-center gap-3 pt-6 text-[14px] text-muted">
      <Loader2 className="size-4 animate-spin" aria-hidden /> Creating your entry…
    </div>
  );
}
