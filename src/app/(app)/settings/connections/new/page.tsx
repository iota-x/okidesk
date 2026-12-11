import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { ButtonLink, PageHeader, SectionLabel, StatusPill } from "@/components/ui";
import { IconRow, NamedTile, type IconName } from "@/components/features/account/icon-ui";

export const metadata: Metadata = { title: "Add a connection" };

const SOON: { title: string; icon: IconName; why: string }[] = [
  { title: "Moodle", icon: "GraduationCap", why: "Moodle needs your college to approve access. Workaround: export your Moodle calendar as .ics and use Any calendar." },
  { title: "Canvas", icon: "BookOpen", why: "Canvas needs your college to approve access. Workaround: copy the calendar feed link from Canvas and use Any calendar." },
  { title: "Blackboard", icon: "School", why: "Blackboard needs your college to approve access. Workaround: export your calendar as .ics and use Any calendar." },
  { title: "Google Drive", icon: "HardDrive", why: "Drive access isn't built yet. Workaround: download the file and add it from Resources." },
  { title: "Email", icon: "Mail", why: "Reading your inbox isn't built yet. Workaround: paste the email text into Import." },
];

export default function NewConnectionPage() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader title="Add a connection" subtitle="Connect a calendar your college uses. Okidesk only reads what you allow." back={{ href: "/settings/connections", label: "Connected accounts" }} />
      <div className="grid grid-cols-2 gap-6">
        <section aria-labelledby="avail">
          <SectionLabel>
            <span id="avail">Available now</span>
          </SectionLabel>
          <div className="flex flex-col gap-2">
            <IconRow title="Google Calendar" meta="Paste your calendar's private iCal link" icon="CalendarDays" href="/calendar/connect-google" />
            <IconRow title="Any calendar (.ics link)" meta="A calendar feed link from your college portal" icon="Link2" href="/calendar/connect-google?kind=ics" />
          </div>
        </section>
        <section aria-labelledby="soon">
          <SectionLabel>
            <span id="soon">Not available yet</span>
          </SectionLabel>
          <div className="flex flex-col gap-2">
            {SOON.map((s) => (
              <div key={s.title} className="flex items-start gap-[14px] rounded-[22px] border-[1.25px] border-line bg-surface p-[11px] pr-5">
                <NamedTile icon={s.icon} />
                <div className="min-w-0 flex-1 pt-[2px]">
                  <p className="flex items-center gap-2 text-[14px] font-bold leading-[18px] text-ink">
                    {s.title} <StatusPill>Not available yet</StatusPill>
                  </p>
                  <p className="mt-1 text-[12px] font-medium leading-[16px] text-muted">{s.why}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-start gap-2 text-[12px] text-muted">
            <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Not every college app allows connections. If yours doesn&apos;t, import a file or share it to Okidesk instead.
          </p>
        </section>
      </div>
      <div className="mt-10">
        <ButtonLink href="/settings/connections" variant="secondary">
          Back to connected accounts
        </ButtonLink>
      </div>
    </div>
  );
}
