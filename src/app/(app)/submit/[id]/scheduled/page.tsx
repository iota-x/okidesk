import { redirect } from "next/navigation";
import { IconRow, Tile } from "@/components/features/submissions/bits";
import { loadSubmission } from "@/components/features/submissions/data";
import { ScheduledActions } from "@/components/features/submissions/scheduled-actions";
import { HonestNotice } from "@/components/features/submissions/notice";
import { dateLabel, timeLabel } from "@/lib/format";
import { reminderAtMs, reminderLabel } from "@/lib/submissions";

export const metadata = { title: "Scheduled · Okidesk" };

export default async function ScheduledPage(props: PageProps<"/submit/[id]/scheduled">) {
  const { id } = await props.params;
  const { sub, destination, tz } = await loadSubmission(id);
  if (sub.status === "draft") redirect(`/submit/${sub.id}/review`);
  if (sub.status !== "scheduled" || !sub.scheduled_for) redirect("/submit/history");
  const at = `${dateLabel(sub.scheduled_for, tz)}, ${timeLabel(sub.scheduled_for, tz)}`;
  const remindAt = new Date(reminderAtMs(sub) ?? 0).toISOString();
  const destLabel = destination?.label ?? "your destination";
  return (
    <div className="mx-auto flex max-w-[352px] flex-col items-center pt-16 text-center">
      <Tile icon="check" shape="square" tone="accent" size={80} className="rounded-[22px]" label="Scheduled" />
      <h1 className="mt-8 text-[28px] font-bold leading-[34px] text-ink">Scheduled</h1>
      <p className="mt-2 text-[13px] text-muted">
        We&apos;ll remind you {reminderLabel(sub.remind_minutes)} handing in.
      </p>

      <div className="mt-8 w-full text-left">
        <IconRow icon={destination?.kind ?? "bell"} title={sub.title} meta={`Hand in at ${at}`} chevron={false} />
        <ol className="mt-5 flex flex-col gap-3 text-[13px] leading-[19px] text-ink">
          <li className="flex gap-3">
            <Tile icon="bell" size={28} />
            <span>
              <span className="font-bold">{dateLabel(remindAt, tz)}, {timeLabel(remindAt, tz)}</span>: we remind you ({reminderLabel(sub.remind_minutes)}).
            </span>
          </li>
          <li className="flex gap-3">
            <Tile icon="download" size={28} />
            <span>You download your file on the hand-in screen.</span>
          </li>
          <li className="flex gap-3">
            <Tile icon="open" size={28} />
            <span>We open {destLabel}. You hand it in, then tell us it&apos;s done.</span>
          </li>
        </ol>
        <HonestNotice where={destLabel} className="mt-6" />
      </div>

      <div className="mt-6 w-full">
        <ScheduledActions id={sub.id} title={sub.title} scheduledFor={sub.scheduled_for} remindMinutes={sub.remind_minutes} destLabel={destLabel} />
      </div>
    </div>
  );
}
