"use client";
import { ErrorState, PageHeader } from "@/components/ui";

export default function SubmitError({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <PageHeader title="Submissions" />
      <div className="max-w-[540px]">
        <ErrorState problem="We couldn't load this page." fix="Check your connection, then try again. Nothing was handed in or changed." onRetry={reset} />
      </div>
    </>
  );
}
