"use client";
import { ErrorState } from "@/components/ui";

export default function JournalsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-[728px] pt-5">
      <ErrorState problem="This page didn't load." fix="Check your connection, then try again. Your entries are safe." onRetry={reset} />
    </div>
  );
}
