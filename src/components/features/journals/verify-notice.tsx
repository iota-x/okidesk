"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { sendShareVerifyLink } from "@/app/(app)/journals/actions";

/** Shown to accounts that haven't proved they own their email yet. */
export function VerifyNotice({ email }: { email: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  return (
    <div className="mb-6 rounded-[18px] border-[1.25px] border-line bg-tint px-5 py-4" role="status">
      <p className="text-[14px] font-semibold text-ink">Confirm your email to see journals shared with you</p>
      <p className="mt-1 text-[13px] text-muted">
        Friends share journals to {email}. To keep them private, we show them once you open a link sent to that address.
      </p>
      {msg ? (
        <p className={`mt-2 text-[13px] ${msg.kind === "error" ? "text-danger" : "text-accent-ink"}`}>{msg.text}</p>
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        className="mt-3"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await sendShareVerifyLink();
            setMsg("error" in r ? { kind: "error", text: r.error } : { kind: "ok", text: r.ok });
          })
        }
      >
        Send confirmation link
      </Button>
    </div>
  );
}
