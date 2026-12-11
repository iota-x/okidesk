import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { loadSubmission } from "@/components/features/submissions/data";
import { ConfirmBar } from "@/components/features/submissions/confirm-button";
import { HonestNotice } from "@/components/features/submissions/notice";
import { IconRow } from "@/components/features/submissions/bits";
import { dateLabel, dueLabel, timeLabel } from "@/lib/format";
import { destinationKindLabel, isHandInNow, reminderLabel } from "@/lib/submissions";

export const metadata = { title: "Review · Okidesk" };

export default async function ReviewPage(props: PageProps<"/submit/[id]/review">) {
  const { id } = await props.params;
  const { sub, deadline, module, destination, files, tz } = await loadSubmission(id);
  if (sub.status === "scheduled") redirect(`/submit/${sub.id}/scheduled`);
  if (sub.status !== "draft") redirect("/submit/history");

  const now = isHandInNow(sub);
  const timeSet = now || Boolean(sub.scheduled_for);
  const missing = files.length === 0 ? "Attach a file first." : !destination ? "Choose where to hand in first." : !timeSet ? "Choose when to hand in first." : null;

  return (
    <>
      <PageHeader title="Review" back={{ href: `/submit/${sub.id}/schedule`, label: "When to hand in" }} subtitle="Check the details. You can still change anything." />
      <div className="max-w-[540px]">
        <div className="flex flex-col gap-2">
          <IconRow
            icon="assignment"
            title="Assignment"
            meta={`${sub.title}${module ? ` · ${module.name}` : ""}${deadline ? ` · due ${dueLabel(deadline.due_at, tz)}` : ""}`}
            href={`/submit/new?id=${sub.id}`}
            ariaLabel="Edit assignment"
          />
          <IconRow
            icon="files"
            title={files.length > 1 ? `Files (${files.length})` : "File"}
            meta={files.length ? files.map((f) => f.name).join(", ") : "Nothing attached yet"}
            tone={files.length ? "default" : "danger"}
            href={`/submit/new?id=${sub.id}`}
            ariaLabel="Edit files"
          />
          <IconRow
            icon={destination?.kind ?? "pin"}
            title="Destination"
            meta={destination ? `${destinationKindLabel(destination.kind)}: ${destination.label}${destination.target ? ` · ${destination.target}` : ""}` : "Not chosen yet"}
            tone={destination ? "default" : "danger"}
            href={`/submit/${sub.id}/destination`}
            ariaLabel="Edit destination"
          />
          <IconRow
            icon="time"
            title="Hand-in time"
            meta={now ? "Now: opens the hand-in screen when you confirm" : sub.scheduled_for ? `${dateLabel(sub.scheduled_for, tz)}, ${timeLabel(sub.scheduled_for, tz)}` : "Not chosen yet"}
            tone={timeSet ? "default" : "danger"}
            href={`/submit/${sub.id}/schedule`}
            ariaLabel="Edit hand-in time"
          />
          <IconRow
            icon="bell"
            title="Reminder"
            meta={now ? "Not needed" : reminderLabel(sub.remind_minutes)}
            href={`/submit/${sub.id}/schedule`}
            ariaLabel="Edit reminder"
          />
        </div>
        <HonestNotice where={destination?.label ?? "your destination"} className="mt-6" />
        {missing ? <p className="mt-3 text-[12px] font-medium text-danger">{missing}</p> : null}
      </div>
      <ConfirmBar id={sub.id} blocked={missing} handInNow={now} />
    </>
  );
}
