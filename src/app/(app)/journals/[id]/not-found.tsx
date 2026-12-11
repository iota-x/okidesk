"use client";
import { NotebookPen } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="max-w-[560px] pt-5">
      <EmptyState
        icon={NotebookPen}
        title="We can't find this entry"
        body="It may have been deleted, set back to private by its owner, or shared with a different email than the one you signed in with."
        action={
          <ButtonLink href="/journals" variant="secondary" size="sm">
            Back to journals
          </ButtonLink>
        }
      />
    </div>
  );
}
