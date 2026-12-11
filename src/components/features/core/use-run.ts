"use client";
import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "./shared";

/** Runs a server action with pending + error state. Never throws to the UI. */
export function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    <R extends ActionResult>(fn: () => Promise<R>, onOk?: (r: R) => void) => {
      setError(null);
      start(async () => {
        try {
          const r = await fn();
          if ("error" in r && r.error) setError(r.error);
          else onOk?.(r);
        } catch {
          setError("Something went wrong on our side. Check your connection and try again.");
        }
      });
    },
    [],
  );
  return { run, pending, error, setError };
}
