"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarPlus, Zap } from "lucide-react";
import { Button, Chip, ErrorState, Field, FloatingActions, Input, Row, SectionLabel, StatusPill } from "@/components/ui";
import { dateLabel, localToISO, timeLabel } from "@/lib/format";
import { REMIND_CHOICES, reminderLabel, validateSchedule } from "@/lib/submissions";
import { saveSchedule } from "@/app/(app)/submit/actions";
import { HonestNotice } from "./notice";
import { SubmissionReminders } from "./reminders";
import { useNow } from "./use-now";

export function ScheduleForm({
  submissionId,
  status,
  tz,
  dueIso,
  initial,
  destLabel,
}: {
  submissionId: string;
  status: string;
  tz: string;
  dueIso: string | null;
  initial: { mode: "now" | "schedule"; date: string; time: string; remind: number };
  destLabel: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState(initial.mode);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [remind, setRemind] = useState(initial.remind);
  const now = useNow();
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const dueText = dueIso ? `${dateLabel(dueIso, tz)}, ${timeLabel(dueIso, tz)}` : null;
  const scheduledIso = date && time ? localToISO(date, time, tz) : null;
  const timeError = mode !== "schedule" || now === null ? null : scheduledIso ? validateSchedule(scheduledIso, dueIso, now, () => dueText ?? "") : "Pick a date and a time for the hand-in.";
  const rescheduling = status === "scheduled";

  async function next() {
    setServerError(null);
    if (mode === "schedule" && timeError) return;
    setSaving(true);
    const r = await saveSchedule(submissionId, mode === "now" ? { mode: "now" } : { mode: "schedule", date, time, remind });
    if ("error" in r) {
      setServerError(r.error);
      setSaving(false);
      return;
    }
    router.push(r.next === "review" ? `/submit/${submissionId}/review` : `/submit/${submissionId}/${r.next}`);
  }

  return (
    <div className="max-w-[540px]">
      <SubmissionReminders />
      <div className="flex flex-col gap-2">
        <Row
          icon={Zap}
          title="Hand in now"
          meta="Open the hand-in screen as soon as you confirm"
          tone={mode === "now" ? "selected" : "default"}
          chevron={false}
          onClick={() => setMode("now")}
          trailing={mode === "now" ? <StatusPill tone="accent">Selected</StatusPill> : null}
        />
        <Row
          icon={CalendarPlus}
          title="Schedule"
          meta="We remind you at a time you pick, before the deadline"
          tone={mode === "schedule" ? "selected" : "default"}
          chevron={false}
          onClick={() => setMode("schedule")}
          trailing={mode === "schedule" ? <StatusPill tone="accent">Selected</StatusPill> : null}
        />
      </div>

      {mode === "schedule" ? (
        <div className="mt-5 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" htmlFor="s-date">
              <Input id="s-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={timeError ? true : undefined} />
            </Field>
            <Field label="Time" htmlFor="s-time">
              <Input id="s-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-invalid={timeError ? true : undefined} />
            </Field>
          </div>

          {dueText ? (
            <Row
              icon={CalendarClock}
              tone={timeError ? "danger" : "default"}
              title={`Deadline: ${dueText}`}
              meta={timeError ?? "Your hand-in time is before the deadline"}
            />
          ) : timeError ? (
            <p role="alert" className="text-[12px] font-medium text-danger">
              {timeError}
            </p>
          ) : null}

          <div>
            <SectionLabel>Remind me</SectionLabel>
            <div role="radiogroup" aria-label="Reminder lead time" className="flex gap-2">
              {REMIND_CHOICES.map((m) => (
                <Chip key={m} selected={remind === m} onClick={() => setRemind(m)}>
                  {m === 60 ? "1 hour" : `${m} min`}
                </Chip>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted">You&apos;ll get a reminder {reminderLabel(remind)} handing in.</p>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-[13px] text-muted">Nothing is scheduled. You&apos;ll go straight to the hand-in screen.</p>
      )}

      <HonestNotice where={destLabel} className="mt-6" />
      {serverError ? (
        <div className="mt-4">
          <ErrorState title="Couldn't save the time" problem={serverError} fix="Change the time above and press Next again." />
        </div>
      ) : null}

      <FloatingActions>
        <Button variant="primary" loading={saving} disabled={mode === "schedule" && Boolean(timeError)} onClick={next} className="min-w-[96px]">
          {rescheduling ? "Save" : "Next"}
        </Button>
      </FloatingActions>
    </div>
  );
}
