import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dayKey } from "@/lib/format";
import { isDayKey } from "@/lib/calendar";
import { PageHeader } from "@/components/ui";
import { EventForm, type EventType } from "@/components/features/core/event-form";

export const metadata = { title: "Add event · Okidesk" };

export default async function NewEventPage(props: PageProps<"/calendar/new">) {
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const [modules, tz] = await Promise.all([getModules(), getTz()]);
  const t = one(sp.type);
  const type: EventType = t === "exam" || t === "class" || t === "event" || t === "deadline" ? t : "deadline";
  const d = one(sp.date);
  const m = one(sp.module);
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/calendar", label: "Calendar" }} title="Add event" />
      <EventForm
        backHref="/calendar"
        modules={modules.map((x) => ({ id: x.id, name: x.name }))}
        defaults={{
          type,
          title: "",
          module_id: modules.some((x) => x.id === m) ? m! : "",
          date: isDayKey(d) ? d : dayKey(new Date(), tz),
          start: "10:00",
          due: "23:00",
          end: "11:00",
          repeat: type === "class",
          repeat_until: "",
          location: "",
          notes: "",
        }}
      />
    </div>
  );
}
