import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules, moduleName } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dateLabel, timeLabel } from "@/lib/format";
import { dayLabel, KIND_LABEL } from "@/lib/calendar";
import type { CalEvent } from "@/lib/types";
import { FloatingActions, PageHeader, SectionLabel } from "@/components/ui";
import { CButtonLink, CRow } from "@/components/features/core/core-ui";
import { DeleteEventButton } from "@/components/features/core/delete-event";

export default async function EventPage(props: PageProps<"/calendar/events/[id]">) {
  const { id } = await props.params;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const ev = data as CalEvent;
  const [modules, tz] = await Promise.all([getModules(), getTz()]);
  const mod = modules.find((m) => m.id === ev.module_id);
  const when = `${dayLabel(ev.starts_at, tz)} · ${timeLabel(ev.starts_at, tz)}${ev.ends_at ? ` – ${timeLabel(ev.ends_at, tz)}` : ""}`;
  const repeats = ev.repeat === "weekly";
  return (
    <div className="max-w-[1104px]">
      <PageHeader
        back={{ href: "/calendar", label: "Calendar" }}
        title={ev.title}
        subtitle={[moduleName(modules, ev.module_id), KIND_LABEL[ev.kind]].filter(Boolean).join(" · ")}
      />
      <div className="max-w-[540px]">
        <SectionLabel>Details</SectionLabel>
        <div className="flex flex-col gap-2">
          <CRow icon="clock" title={when} meta={repeats ? `Repeats every week${ev.repeat_until ? ` until ${dateLabel(`${ev.repeat_until}T12:00:00Z`, "UTC")}` : ""}` : "Does not repeat"} />
          {ev.location ? <CRow icon="pin" title={ev.location} meta="Location" /> : null}
          {mod ? <CRow href={`/courses/${mod.id}`} icon="book" title={mod.name} meta={mod.code ?? "Course"} /> : null}
        </div>
        {ev.notes ? (
          <>
            <SectionLabel className="mt-6">Notes</SectionLabel>
            <p className="whitespace-pre-wrap text-[14px] leading-[22px] text-ink">{ev.notes}</p>
          </>
        ) : null}
      </div>
      <FloatingActions>
        <DeleteEventButton id={ev.id} title={ev.title} repeats={repeats} />
        <CButtonLink href={`/calendar/events/${ev.id}/edit`} variant="primary" icon={undefined}>
          Edit event
        </CButtonLink>
      </FloatingActions>
    </div>
  );
}
