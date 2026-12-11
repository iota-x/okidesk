import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { isoToLocal } from "@/lib/format";
import type { CalEvent } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { EventForm, type EventType } from "@/components/features/core/event-form";

export const metadata = { title: "Edit event · Okidesk" };

export default async function EditEventPage(props: PageProps<"/calendar/events/[id]/edit">) {
  const { id } = await props.params;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const ev = data as CalEvent;
  const [modules, tz] = await Promise.all([getModules(), getTz()]);
  const start = isoToLocal(ev.starts_at, tz);
  const end = ev.ends_at ? isoToLocal(ev.ends_at, tz) : null;
  const type: EventType = ev.kind === "class" || ev.kind === "exam" ? ev.kind : "event";
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: `/calendar/events/${id}`, label: ev.title }} title="Edit event" />
      <EventForm
        id={id}
        backHref={`/calendar/events/${id}`}
        modules={modules.map((x) => ({ id: x.id, name: x.name }))}
        defaults={{
          type,
          title: ev.title,
          module_id: ev.module_id ?? "",
          date: start.date,
          start: start.time,
          due: start.time,
          end: end?.time ?? "",
          repeat: ev.repeat === "weekly",
          repeat_until: ev.repeat_until ?? "",
          location: ev.location ?? "",
          notes: ev.notes ?? "",
        }}
      />
    </div>
  );
}
