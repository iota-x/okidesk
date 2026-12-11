import { PageHeader } from "@/components/ui";
import { loadSubmission } from "@/components/features/submissions/data";
import { ScheduleForm } from "@/components/features/submissions/schedule-form";
import { isoToLocal } from "@/lib/format";
import { DEFAULT_REMIND, REMIND_CHOICES, defaultScheduleMs, isHandInNow } from "@/lib/submissions";
import { redirect } from "next/navigation";

export const metadata = { title: "When to hand in · Okidesk" };

export default async function SchedulePage(props: PageProps<"/submit/[id]/schedule">) {
  const { id } = await props.params;
  const { sub, deadline, destination, tz } = await loadSubmission(id);
  if (sub.status === "submitted" || sub.status === "graded" || sub.status === "cancelled") redirect("/submit/history");
  const startIso = sub.scheduled_for ?? new Date(defaultScheduleMs(deadline?.due_at ?? null)).toISOString();
  const { date, time } = isoToLocal(startIso, tz);
  const remind = (REMIND_CHOICES as readonly number[]).includes(sub.remind_minutes) ? sub.remind_minutes : DEFAULT_REMIND;
  const rescheduling = sub.status === "scheduled";
  return (
    <>
      <PageHeader
        title={rescheduling ? "Reschedule" : "When to hand in"}
        back={rescheduling ? { href: `/submit/${sub.id}/scheduled`, label: "Scheduled" } : { href: `/submit/${sub.id}/permission`, label: "What Okidesk will do" }}
        subtitle={sub.title}
      />
      <ScheduleForm
        submissionId={sub.id}
        status={sub.status}
        tz={tz}
        dueIso={deadline?.due_at ?? null}
        initial={{ mode: isHandInNow(sub) ? "now" : "schedule", date, time, remind }}
        destLabel={destination?.label ?? "your destination"}
      />
    </>
  );
}
