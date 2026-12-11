"use client";
import { ErrorState } from "@/components/ui";

export default function SettingsError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState problem="We couldn't load your settings." fix="Check your connection and try again." onRetry={reset} />;
}
