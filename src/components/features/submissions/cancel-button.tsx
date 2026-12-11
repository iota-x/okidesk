"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { cancelSubmission, restoreSubmission } from "@/app/(app)/submit/actions";

/** One-click cancel with Undo. Used on every scheduled item. */
export function CancelSubmissionButton({
  id,
  title,
  variant = "ghost",
  size = "sm",
  label = "Cancel",
  redirectTo,
}: {
  id: string;
  title: string;
  variant?: "ghost" | "outline" | "danger" | "secondary";
  size?: "sm" | "md";
  label?: string;
  redirectTo?: string;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <Button
      variant={variant}
      size={size}
      loading={pending}
      aria-label={`${label} ${title}`}
      onClick={() =>
        start(async () => {
          const r = await cancelSubmission(id);
          if ("error" in r && r.error) {
            toast({ kind: "error", text: r.error });
            return;
          }
          toast({
            kind: "success",
            text: `Cancelled "${title}". Nothing was handed in.`,
            action: {
              label: "Undo",
              onClick: async () => {
                const u = await restoreSubmission(id);
                if ("error" in u && u.error) toast({ kind: "error", text: u.error });
                else router.refresh();
              },
            },
          });
          if (redirectTo) router.push(redirectTo);
          else router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
