"use client";
import { ErrorState } from "@/components/ui";

export default function ProfileError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState problem="We couldn't load your profile." fix="Check your connection and try again." onRetry={reset} />;
}
