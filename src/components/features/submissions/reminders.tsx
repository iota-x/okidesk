"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/app/toast";
import { timeLabel } from "@/lib/format";

type Due = { id: string; title: string; scheduled_for: string; remind_minutes: number };

const POLL_MS = 60000;
export const snoozeKey = (id: string) => `oki.snooze.${id}`;
const shownKey = (d: Due) => `oki.reminded.${d.id}.${d.scheduled_for}`;

function safeGet(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function safeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage blocked: reminders may repeat, which is safe */
  }
}

/**
 * Polls /api/submissions/due once a minute. When a scheduled submission's reminder time
 * has passed, shows a browser notification (if allowed) and an in-app toast that opens the
 * hand-in screen. Each reminder is shown once per schedule (tracked in localStorage), and
 * "snooze" pushes it back. Okidesk never hands anything in: this only reminds.
 * Safe to mount more than once (pages and layout): the shown marker is set synchronously.
 */
export function SubmissionReminders() {
  const toast = useToast();
  const router = useRouter();
  const live = useRef({ toast, router });
  useEffect(() => {
    live.current = { toast, router };
  });

  useEffect(() => {
    let stop = false;
    async function check() {
      let items: Due[] = [];
      try {
        const res = await fetch("/api/submissions/due", { cache: "no-store" });
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
        items = ((await res.json()) as { items: Due[] }).items;
      } catch {
        return; // offline: try again next minute
      }
      if (stop) return;
      for (const d of items) {
        if (typeof window !== "undefined" && window.location.pathname === `/submit/${d.id}/hand-in`) continue;
        const snoozedUntil = Number(safeGet(snoozeKey(d.id)) ?? 0);
        if (snoozedUntil > Date.now()) continue;
        const key = shownKey(d);
        const prior = safeGet(key);
        // shown already, and not snoozed since: don't repeat
        if (prior && Number(prior) >= snoozedUntil) continue;
        safeSet(key, String(Date.now()));
        const at = timeLabel(d.scheduled_for);
        const text = `Time to hand in ${d.title} (planned for ${at}).`;
        const open = () => live.current.router.push(`/submit/${d.id}/hand-in`);
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            const n = new Notification("Okidesk: time to hand in", { body: `${d.title}, planned for ${at}. Okidesk won't hand it in for you.`, tag: `oki-${d.id}` });
            n.onclick = () => {
              window.focus();
              open();
              n.close();
            };
          } catch {
            /* some browsers only allow notifications from a service worker */
          }
        }
        live.current.toast({ kind: "info", text, action: { label: "Open", onClick: open } });
      }
    }
    void check();
    const t = setInterval(check, POLL_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return null;
}
