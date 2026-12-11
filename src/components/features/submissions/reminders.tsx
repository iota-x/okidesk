"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui";
import { cancelSubmission, restoreSubmission } from "@/app/(app)/submit/actions";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/app/toast";
import { timeLabel } from "@/lib/format";

type Due = { id: string; title: string; file_name?: string | null; scheduled_for: string; remind_minutes: number };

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
let cardOwner: symbol | null = null;

export function SubmissionReminders() {
  const toast = useToast();
  const router = useRouter();
  const [card, setCard] = useState<Due | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const me = useRef(Symbol("reminders"));

  const live = useRef({ toast, router });
  useEffect(() => {
    live.current = { toast, router };
  });

  useEffect(() => {
    let stop = false;
    const token = me.current;
    if (!cardOwner) cardOwner = token;
    const demo = new URLSearchParams(window.location.search).get("demoReminder") === "1";
    async function check() {
      let items: Due[] = [];
      try {
        const res = await fetch(demo ? "/api/submissions/due?demo=1" : "/api/submissions/due", { cache: "no-store" });
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
        items = ((await res.json()) as { items: Due[] }).items;
      } catch {
        return; // offline: try again next minute
      }
      if (stop) return;
      if (demo) {
        if (cardOwner === token && items[0]) setCard(items[0]);
        return;
      }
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
        if (cardOwner === token) setCard(d);
        else live.current.toast({ kind: "info", text, action: { label: "Open", onClick: open } });
      }
    }
    void check();
    const t = setInterval(check, POLL_MS);
    return () => {
      stop = true;
      clearInterval(t);
      if (cardOwner === token) cardOwner = null;
    };
  }, []);

  if (!card) return null;
  const close = () => {
    setCard(null);
    setConfirming(false);
  };
  async function cancel() {
    if (!card) return;
    setBusy(true);
    const r = await cancelSubmission(card.id);
    setBusy(false);
    if ("error" in r && r.error) {
      toast({ kind: "error", text: r.error });
      return;
    }
    const { id, title } = card;
    close();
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
    router.refresh();
  }
  const what = card.file_name || card.title;
  return (
    <div role="alert" className="fixed bottom-6 right-6 z-50 w-[430px] max-w-[calc(100vw-48px)] rounded-[22px] border border-line bg-surface p-6 shadow-pop">
      <button type="button" aria-label="Dismiss reminder" onClick={close} className="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-tint focus-visible:outline-2 focus-visible:outline-accent-strong">
        <X size={16} strokeWidth={1.75} />
      </button>
      <p className="text-[12px] font-bold text-muted">Okidesk · now</p>
      <p className="mt-2 pr-8 text-[17px] font-bold leading-[24px] text-ink">
        {confirming ? `Cancel the hand-in of ${what}?` : `Hand in ${what} at ${timeLabel(card.scheduled_for)}`}
      </p>
      {confirming ? <p className="mt-1 text-[13px] text-muted">Nothing has been handed in. You can undo this.</p> : null}
      <div className="mt-5 flex gap-3">
        {confirming ? (
          <>
            <Button variant="danger" loading={busy} onClick={cancel} className="flex-1">
              Yes, cancel it
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} className="flex-1">
              Keep it
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={() => router.push(`/submit/${card.id}/hand-in`)} className="flex-1">
              Review
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(true)} className="flex-1">
              Cancel hand-in
            </Button>
          </>
        )}
      </div>
      <Link href={`/submit/${card.id}/scheduled`} className="mt-3 inline-flex min-h-11 items-center text-[12px] text-muted underline-offset-2 hover:text-ink hover:underline">
        Open submission
      </Link>
    </div>
  );
}
