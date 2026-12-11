"use client";
import { useSyncExternalStore } from "react";

const TICK_MS = 15000;
let tick = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    tick = Date.now();
    timer = setInterval(() => {
      tick = Date.now();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
const snapshot = () => (tick ||= Date.now());

/** Current time in ms, refreshed every 15 seconds. null during server render (so there is no hydration mismatch). */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
