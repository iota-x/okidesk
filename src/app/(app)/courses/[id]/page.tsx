import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dayKey, relative, timeLabel, dateLabel } from "@/lib/format";
import { addDays, buildItems, dayLabel, KIND_LABEL, sortDeadlines } from "@/lib/calendar";
import type { CalEvent, Deadline, Journal, OkiFile } from "@/lib/types";
import { FloatingActions, PageHeader, SectionLabel, StatusPill } from "@/components/ui";
import { CButtonLink, CEmpty, CRow } from "@/components/features/core/core-ui";
import { CourseActions } from "@/components/features/core/module-form";
import { AddDeadlineButton, DeadlineRow } from "@/components/features/core/deadline-ui";
import { deadlineVM } from "@/components/features/core/vm";
import { colorDot } from "@/components/features/core/shared";

export default async function CoursePage(props: PageProps<"/courses/[id]">) {
  const { id } = await props.params;
  const { supabase } = await requireUser();
  const tz = await getTz();
  const now = new Date();
  const { data: mod } = await supabase.from("oki_modules").select("*").eq("id", id).maybeSingle();
  if (!mod) notFound();

  const [modules, dls, evs, files, journals] = await Promise.all([
    getModules(),
    supabase.from("oki_deadlines").select("*").eq("module_id", id),
    supabase.from("oki_events").select("*").eq("module_id", id),
    supabase.from("oki_files").select("*").eq("module_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("oki_journals").select("*").eq("module_id", id).order("updated_at", { ascending: false }).limit(5),
  ]);
  const deadlines = sortDeadlines((dls.data ?? []) as Deadline[]);
  const today = dayKey(now, tz);
  const upcoming = buildItems({ events: (evs.data ?? []) as CalEvent[], deadlines: [], fromKey: today, toKey: addDays(today, 28), tz })
    .filter((i) => new Date(i.endsAt ?? i.startsAt) >= now)
    .slice(0, 6);
  const fileList = (files.data ?? []) as OkiFile[];
  const journalList = (journals.data ?? []) as Journal[];
  const moduleOptions = modules.map((m) => ({ id: m.id, name: m.name }));
  const subtitle = [mod.code, mod.tutor, mod.room ? `Room ${mod.room}` : null].filter(Boolean).join(" · ");

  return (
    <div className="max-w-[1104px]">
      <PageHeader
        back={{ href: "/home", label: "Home" }}
        title={
          <span className="flex items-center gap-3">
            <span aria-hidden className={`size-3 shrink-0 rounded-full ${colorDot(mod.color)}`} />
            {mod.name}
            {mod.archived ? <StatusPill>Archived</StatusPill> : null}
          </span>
        }
        subtitle={subtitle || undefined}
        actions={<CourseActions module={mod} />}
      />
      <div className="grid grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          <section aria-label="Deadlines">
            <SectionLabel action={<AddDeadlineButton modules={moduleOptions} moduleId={id} />}>Deadlines</SectionLabel>
            <div className="flex flex-col gap-2">
              {deadlines.length === 0 ? (
                <CEmpty icon="clipboard" title="No deadlines yet" body="Add the next assignment or exam so it shows up on Home and in your calendar." />
              ) : (
                deadlines.map((d) => <DeadlineRow key={d.id} d={deadlineVM(d, tz, now)} modules={moduleOptions} />)
              )}
            </div>
          </section>

          <section aria-label="Journals">
            <SectionLabel>Journals</SectionLabel>
            <div className="flex flex-col gap-2">
              {journalList.length === 0 ? (
                <CEmpty
                  icon="journal"
                  title="No journal entries"
                  body="Write down what you learn in this course."
                  action={
                    <CButtonLink size="sm" variant="secondary" href={`/journals/new?module=${id}`}>
                      New journal entry
                    </CButtonLink>
                  }
                />
              ) : (
                journalList.map((j) => (
                  <CRow
                    key={j.id}
                    href={`/journals/${j.id}`}
                    icon="journal"
                    title={j.title}
                    meta={`${j.visibility === "shared" ? "Shared" : "Private"} · edited ${relative(j.updated_at, now)}`}
                  />
                ))
              )}
            </div>
          </section>

          <section aria-label="Files">
            <SectionLabel>Files</SectionLabel>
            <div className="flex flex-col gap-2">
              {fileList.length === 0 ? (
                <CEmpty
                  icon="file"
                  title="No files yet"
                  body="Save slides, links and notes for this course."
                  action={
                    <CButtonLink size="sm" variant="secondary" href={`/resources/new?module=${id}`}>
                      Add a file
                    </CButtonLink>
                  }
                />
              ) : (
                fileList.map((f) => (
                  <CRow
                    key={f.id}
                    href={`/resources/${f.id}`}
                    icon={f.kind === "link" ? "link" : f.kind === "note" ? "note" : "file"}
                    title={f.name}
                    meta={`${f.kind === "link" ? "Link" : f.kind === "note" ? "Note" : "File"} · added ${dateLabel(f.created_at, tz)}`}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section aria-label="Upcoming classes">
            <SectionLabel>Upcoming</SectionLabel>
            <div className="flex flex-col gap-2">
              {upcoming.length === 0 ? (
                <CEmpty
                  icon="calendar"
                  title="No classes in the next 4 weeks"
                  body="Add the timetable for this course."
                  action={
                    <CButtonLink size="sm" variant="secondary" href="/calendar/new?type=class">
                      Add a class
                    </CButtonLink>
                  }
                />
              ) : (
                upcoming.map((i) => (
                  <CRow
                    key={i.key}
                    href={i.href}
                    icon="calendar"
                    title={i.title}
                    meta={`${KIND_LABEL[i.kind]} · ${dayLabel(i.startsAt, tz)} · ${timeLabel(i.startsAt, tz)}${i.location ? ` · ${i.location}` : ""}`}
                  />
                ))
              )}
            </div>
          </section>
          {mod.tutor || mod.tutor_email ? (
            <section aria-label="Tutor">
              <SectionLabel>Tutor</SectionLabel>
              <CRow
                icon="book"
                title={mod.tutor ?? mod.tutor_email ?? ""}
                meta={mod.tutor_email ?? undefined}
                href={mod.tutor_email ? `mailto:${mod.tutor_email}` : undefined}
              />
            </section>
          ) : null}
        </div>
      </div>
      <FloatingActions>
        <CButtonLink href={`/journals/new?module=${id}`} variant="primary">
          + New journal
        </CButtonLink>
      </FloatingActions>
    </div>
  );
}
