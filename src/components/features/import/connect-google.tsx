"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, RefreshCw } from "lucide-react";
import { Button, ButtonLink, Field, Input, Modal, Row, SectionLabel, StatusPill } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { connectGoogleCalendar, disconnectGoogleCalendar, syncNow } from "@/app/(app)/calendar/connect-google/actions";
import { InlineError } from "./inline-error";

export type ConnView = { id: string; label: string; status: "connected" | "error" | "disconnected"; synced: string | null };

const STEPS = [
  "On a computer, open Google Calendar, click the gear icon, then Settings.",
  "In the left menu, under Settings for my calendars, click the calendar you want.",
  "Scroll down to Integrate calendar and copy Secret address in iCal format.",
  "Paste it below.",
];

export function ConnectGoogle({ connections, eventCount }: { connections: ConnView[]; eventCount: number }) {
  const router = useRouter();
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<ConnView | null>(null);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("connect");
    const fd = new FormData();
    fd.set("url", url);
    try {
      const r = await connectGoogleCalendar(fd);
      if ("error" in r) setError(r.error);
      else {
        toast({ kind: "success", text: `Connected. ${r.added} new and ${r.updated} updated event${r.added + r.updated === 1 ? "" : "s"}.` });
        setUrl("");
        router.refresh();
      }
    } catch {
      setError("Something went wrong on our side. Check your connection and try again.");
    }
    setBusy(null);
  }

  async function sync(c: ConnView) {
    setBusy(`sync-${c.id}`);
    try {
      const r = await syncNow(c.id);
      if ("error" in r) toast({ kind: "error", text: r.error });
      else toast({ kind: "success", text: r.added + r.updated === 0 ? "Already up to date." : `Synced: ${r.added} new, ${r.updated} updated.` });
      router.refresh();
    } catch {
      toast({ kind: "error", text: "Sync failed. Check your connection and try again." });
    }
    setBusy(null);
  }

  async function disconnect(removeEvents: boolean) {
    if (!leaving) return;
    setBusy("disconnect");
    try {
      const r = await disconnectGoogleCalendar(leaving.id, removeEvents);
      if ("error" in r) toast({ kind: "error", text: r.error });
      else toast({ kind: "success", text: removeEvents ? `Disconnected and removed ${r.removed} event${r.removed === 1 ? "" : "s"}.` : "Disconnected. Your events are still in the calendar." });
      setLeaving(null);
      router.refresh();
    } catch {
      toast({ kind: "error", text: "We couldn't disconnect. Try again." });
    }
    setBusy(null);
  }

  return (
    <div className="flex max-w-[540px] flex-col gap-6">
      {connections.length ? (
        <section aria-label="Connected calendars">
          <SectionLabel>Connected</SectionLabel>
          <ul className="flex flex-col gap-3">
            {connections.map((c) => (
              <li key={c.id} className="flex flex-col gap-2">
                <Row
                  icon={CalendarCheck}
                  title={c.label}
                  meta={c.status === "error" ? "Last sync failed. Try Sync now, or paste a fresh link." : c.synced ? `Synced ${c.synced}` : "Not synced yet"}
                  badge={<StatusPill tone={c.status === "error" ? "danger" : "accent"}>{c.status === "error" ? "Needs attention" : "Connected"}</StatusPill>}
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" icon={RefreshCw} loading={busy === `sync-${c.id}`} disabled={busy !== null} onClick={() => sync(c)}>
                    Sync now
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setLeaving(c)}>
                    Disconnect
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted">
            {eventCount} event{eventCount === 1 ? "" : "s"} from Google Calendar in your calendar. Changes in Google show up here when you press Sync now.
          </p>
        </section>
      ) : null}

      <section aria-label="How to connect">
        <SectionLabel>{connections.length ? "Connect another calendar" : "How to get your link"}</SectionLabel>
        <ol className="mb-4 flex flex-col gap-3">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-[13px] text-ink">
              <span aria-hidden className="mt-px inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-tint text-[11px] font-bold text-accent-ink">
                {i + 1}
              </span>
              <span className="pt-[3px]">{s}</span>
            </li>
          ))}
        </ol>
        <form onSubmit={connect} className="flex flex-col gap-4">
          <Field label="Secret address in iCal format" htmlFor="ical" hint="Treat this link like a password: anyone who has it can read that calendar. You can reset it in the same place in Google Calendar.">
            <Input id="ical" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" disabled={busy !== null} autoComplete="off" spellCheck={false} />
          </Field>
          {error ? <InlineError>{error}</InlineError> : null}
          <div className="flex gap-3">
            <Button type="submit" variant="primary" loading={busy === "connect"} disabled={busy !== null || !url.trim()}>
              {busy === "connect" ? "Connecting…" : "Connect and import"}
            </Button>
            <ButtonLink href="/calendar/import" variant="secondary">
              Cancel
            </ButtonLink>
          </div>
        </form>
      </section>

      <section aria-label="What we access">
        <SectionLabel>What we access</SectionLabel>
        <p className="text-[13px] text-ink">Event titles, dates, times and places from the calendar you paste. We only read events and never change them.</p>
      </section>

      <Modal
        open={leaving !== null}
        onClose={() => (busy ? undefined : setLeaving(null))}
        title="Disconnect this calendar?"
        width={480}
        footer={
          <>
            <Button variant="primary" size="lg" loading={busy === "disconnect"} disabled={busy !== null} onClick={() => disconnect(false)}>
              Disconnect and keep events
            </Button>
            <Button variant="danger" size="lg" disabled={busy !== null} onClick={() => disconnect(true)}>
              Disconnect and remove events
            </Button>
            <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => setLeaving(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-ink">
          {leaving?.label} added {eventCount} event{eventCount === 1 ? "" : "s"} to your calendar. Keep them, or remove them along with the connection? Removing can&apos;t be undone.
        </p>
      </Modal>
    </div>
  );
}
