import Link from "next/link";
import { Settings, User, type LucideIcon } from "lucide-react";
import { ButtonLink, CountBadge, PageHeader, SectionLabel, StatusPill } from "@/components/ui";
import { CEmpty, CRow } from "@/components/features/core/core-ui";
import { requireUser } from "@/lib/supabase/server";
import { getModules, moduleName } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dueLabel, shortDay } from "@/lib/format";
import type { Deadline } from "@/lib/types";
import { AddCourseRow, AddFirstCourseButton } from "@/components/features/core/module-form";
import { SampleTermButton } from "@/components/features/core/sample-term-button";
import { HomeNotices } from "@/components/features/core/home-notices";

export const metadata = { title: "Home · Okidesk" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function Home(props: PageProps<"/home">) {
  const sp = await props.searchParams;
  const welcome = sp.welcome === "1";
  const guest = sp.guest === "1";
  const { supabase } = await requireUser();
  const tz = await getTz();
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();

  const [modules, open, files, scheduled] = await Promise.all([
    getModules(),
    supabase.from("oki_deadlines").select("*").neq("status", "done").order("due_at"),
    supabase.from("oki_files").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
    supabase.from("oki_submissions").select("id", { count: "exact", head: true }).eq("status", "scheduled"),
  ]);
  const deadlines = (open.data ?? []) as Deadline[];
  const overdue = deadlines.filter((d) => new Date(d.due_at) < now).slice(0, 3);
  const upcoming = deadlines.filter((d) => new Date(d.due_at) >= now).slice(0, 2);
  const dueSoon = [...overdue, ...upcoming];
  const inbox = files.count ?? 0;
  const scheduledCount = scheduled.count ?? 0;
  const noModules = modules.length === 0;

  return (
    <div className="relative max-w-[1104px] pt-1">
      <HomeNotices welcome={welcome} guest={guest} />
      <div className="absolute -top-[3px] right-0 z-10 flex gap-3">
        <TopButton href="/profile" label="Profile" icon={User} />
        <TopButton href="/settings" label="Settings" icon={Settings} />
      </div>
      <PageHeader title="Home" />
      {guest ? (
        <p className="-mt-2 mb-6 rounded-full border border-line bg-tint px-5 py-2.5 text-[13px] text-ink">
          You&apos;re exploring a sample term as a guest.{" "}
          <Link href="/profile/email" className="font-bold text-accent-ink underline underline-offset-2">
            Add an email in Profile
          </Link>{" "}
          to keep it.
        </p>
      ) : null}

      {noModules ? (
        <CEmpty
          icon="book"
          className="max-w-[540px]"
          title="No courses yet"
          body="Add a course to start tracking deadlines, classes and files, or load a made-up sample term to look around first."
          action={
            <div className="flex flex-wrap gap-3">
              <AddFirstCourseButton />
              <SampleTermButton />
            </div>
          }
        />
      ) : (
        <div className="grid max-w-[1104px] grid-cols-2 gap-6">
          <div>
            <SectionLabel>Due soon</SectionLabel>
            <div className="flex flex-col gap-2">
              {dueSoon.length === 0 ? (
                <CEmpty
                  icon="clipboard"
                  title="Nothing due"
                  body="No open deadlines. Add one from a course page or the calendar."
                  action={
                    <ButtonLink href="/calendar/new" size="sm" variant="secondary">
                      Add a deadline
                    </ButtonLink>
                  }
                />
              ) : (
                dueSoon.map((d) => {
                  const late = new Date(d.due_at) < now;
                  const mod = moduleName(modules, d.module_id);
                  return (
                    <CRow
                      key={d.id}
                      href={`/briefs/${d.id}`}
                      icon="clipboard"
                      tone={late ? "danger" : "default"}
                      title={d.title}
                      meta={`${mod ? mod + " · " : ""}Due ${dueLabel(d.due_at, tz, now)}`}
                      badge={late ? <StatusPill tone="warn">Overdue</StatusPill> : undefined}
                    />
                  );
                })
              )}
              <div className="mt-2 grid grid-cols-2 gap-6">
                <CRow href="/resources?filter=recent" icon="inbox" title="Inbox" meta={inbox ? `${plural(inbox, "new file", "new files")}` : "No new files"} />
                <CRow href="/submit/history" icon="calendar-clock" title="Scheduled" meta={scheduledCount ? plural(scheduledCount, "submission", "submissions") : "None scheduled"} />
              </div>
            </div>

            <SectionLabel className="mt-6">Quick actions</SectionLabel>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/submit/new" variant="primary" className="min-w-[164px]">
                + New submission
              </ButtonLink>
              <ButtonLink href="/calendar/import" variant="secondary" className="min-w-[164px]">
                Import schedule
              </ButtonLink>
              <ButtonLink href="/journals/new" variant="secondary" className="min-w-[164px]">
                New journal entry
              </ButtonLink>
            </div>
          </div>

          <div>
            <SectionLabel>Courses</SectionLabel>
            <div className="flex flex-col gap-2">
              {modules.map((m) => {
                const mine = deadlines.filter((d) => d.module_id === m.id);
                const next = mine[0];
                return (
                  <CRow
                    key={m.id}
                    href={`/courses/${m.id}`}
                    icon="book"
                    title={m.name}
                    meta={next ? `${mine.length} pending · ${next.title}, ${shortDay(next.due_at, tz)}` : "Nothing pending"}
                    badge={<CountBadge n={mine.length} />}
                  />
                );
              })}
              <AddCourseRow />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TopButton({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="relative inline-flex size-[38px] items-center justify-center rounded-full border border-line bg-tint text-accent-ink transition-colors before:absolute before:-inset-[3px] before:content-[''] hover:bg-tint-2 active:bg-accent"
    >
      <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
