"use client";
import { ErrorState } from "@/components/ui";

export default function EntryError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-[560px] pt-5">
      <ErrorState problem="This entry didn't load." fix="Check your connection and try again. Anything you typed was saved as you went." onRetry={reset} />
    </div>
  );
}
