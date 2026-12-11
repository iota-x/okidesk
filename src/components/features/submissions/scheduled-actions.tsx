"use client";
import { CalendarPlus } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
import { buildIcs } from "@/lib/submissions";
import { CancelSubmissionButton } from "./cancel-button";
import { SubmissionReminders } from "./reminders";

export function ScheduledActions({
  id,
  title,
  scheduledFor,
  remindMinutes,
  destLabel,
}: {
  id: string;
  title: string;
  scheduledFor: string;
  remindMinutes: number;
  destLabel: string;
}) {
  function download() {
    const ics = buildIcs({
      uid: id,
      title,
      startsAt: scheduledFor,
      remindMinutes,
      description: `Hand in ${title} to ${destLabel}. Okidesk won't hand it in for you: open Okidesk, download your file and submit it yourself.`,
      url: `${window.location.origin}/submit/${id}/hand-in`,
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hand-in-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "submission"}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="flex w-full flex-col gap-3">
      <SubmissionReminders />
      <ButtonLink href="/submit/history" variant="primary" size="lg">
        View submissions
      </ButtonLink>
      <div className="grid grid-cols-2 gap-3">
        <ButtonLink href={`/submit/${id}/schedule`} variant="outline">
          Reschedule
        </ButtonLink>
        <CancelSubmissionButton id={id} title={title} variant="outline" size="md" label="Cancel" redirectTo="/submit/history" />
      </div>
      <Button variant="ghost" icon={CalendarPlus} onClick={download}>
        Add to calendar
      </Button>
    </div>
  );
}
