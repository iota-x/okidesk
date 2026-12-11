"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, Check, X } from "lucide-react";
import { Button, Checkbox, FloatingActions, IconTile, SectionLabel } from "@/components/ui";
import { SubmissionReminders } from "./reminders";

type Perm = "granted" | "denied" | "default" | "unsupported";

const permListeners = new Set<() => void>();
function subscribePerm(cb: () => void) {
  permListeners.add(cb);
  return () => {
    permListeners.delete(cb);
  };
}
function readPerm(): Perm {
  return "Notification" in window ? (Notification.permission as Perm) : "unsupported";
}

const WILL = [
  "Remind you at the time you pick, in the app and (if you allow it) as a browser notification.",
  "Open the place you hand in, with your file ready to download.",
  "Keep a record of what you handed in and when, once you tell us it's done.",
];
const WONT = [
  "Send, upload or email anything to your university or tutor.",
  "Log in to Moodle, Canvas, Drive or your email for you.",
  "Mark anything as handed in until you say so.",
];

export function PermissionForm({ submissionId, destLabel }: { submissionId: string; destLabel: string }) {
  const router = useRouter();
  const [understood, setUnderstood] = useState(false);
  const perm = useSyncExternalStore(subscribePerm, readPerm, () => "default" as Perm);
  const [asking, setAsking] = useState(false);

  async function ask() {
    if (!("Notification" in window)) return;
    setAsking(true);
    try {
      await Notification.requestPermission();
    } finally {
      permListeners.forEach((l) => l());
      setAsking(false);
    }
  }

  function next() {
    router.push(`/submit/${submissionId}/schedule`);
  }

  return (
    <div className="max-w-[728px]">
      <SubmissionReminders />
      <div className="grid grid-cols-2 gap-6">
        <section aria-labelledby="will">
          <SectionLabel>
            <span id="will">Okidesk will</span>
          </SectionLabel>
          <ul className="flex flex-col gap-3">
            {WILL.map((t) => (
              <li key={t} className="flex gap-3 text-[13px] leading-[19px] text-ink">
                <IconTile icon={Check} tone="accent" size={24} />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="wont">
          <SectionLabel>
            <span id="wont">Okidesk won&apos;t</span>
          </SectionLabel>
          <ul className="flex flex-col gap-3">
            {WONT.map((t) => (
              <li key={t} className="flex gap-3 text-[13px] leading-[19px] text-ink">
                <IconTile icon={X} tone="danger" size={24} />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-6 max-w-[540px] text-[13px] leading-[19px] text-muted">
        So after the reminder, you open {destLabel}, hand in the file, and come back to tell us it&apos;s done. You can cancel or reschedule from Submissions at any time, with one click.
      </p>

      <div className="mt-6 max-w-[540px] rounded-[22px] border-[1.25px] border-line bg-surface p-5">
        <Checkbox checked={understood} onChange={setUnderstood} label={<span className="font-bold">I understand Okidesk won&apos;t hand this in for me</span>} id="understood" />
      </div>

      <div className="mt-4 flex max-w-[540px] items-center gap-4 rounded-[22px] border-[1.25px] border-line bg-surface p-5">
        <IconTile icon={perm === "denied" || perm === "unsupported" ? BellOff : Bell} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-ink">Browser notifications (optional)</p>
          <p className="mt-1 text-[12px] leading-[17px] text-muted" aria-live="polite" data-testid="notif-state">
            {perm === "granted"
              ? "On. We'll show a notification when it's time to hand in."
              : perm === "denied"
                ? "Blocked in your browser settings. In-app reminders still work while Okidesk is open. To change it, allow notifications for this site in your browser."
                : perm === "unsupported"
                  ? "This browser can't show notifications. In-app reminders still work while Okidesk is open."
                  : "Off. In-app reminders work without this, but only while Okidesk is open."}
          </p>
        </div>
        {perm === "default" ? (
          <Button size="sm" variant="outline" loading={asking} onClick={ask}>
            Allow browser notifications
          </Button>
        ) : null}
      </div>

      <FloatingActions>
        <Button variant="primary" disabled={!understood} onClick={next} className="min-w-[96px]">
          Next
        </Button>
      </FloatingActions>
    </div>
  );
}
