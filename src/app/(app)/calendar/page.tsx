import { requireUser } from "@/lib/supabase/server";
import { getModules, moduleName } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dayHeading, dayKey, localToISO, monthLabel, timeLabel } from "@/lib/format";
import { addDays, buildItems, dayLabel, groupByDay, isDayKey, KIND_LABEL, monthGrid, monthParam, parseMonth, shiftMonth, type CalItem, type ItemKind } from "@/lib/calendar";
import type { CalEvent, Deadline } from "@/lib/types";
import { clsx as cx } from "clsx";
import { ButtonLink, FloatingActions, PageHeader } from "@/components/ui";
import { CButtonLink, CEmpty, CRow, type IconName } from "@/components/features/core/core-ui";
import { FilterChips, ViewSwitch, type CalFilter } from "@/components/features/core/calendar-controls";
import Link from "next/link";

export const metadata = { title: "Calendar · Okidesk" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ICON: Record<ItemKind, IconName> = { deadline: "clipboard", class: "book", exam: "file", event: "calendar", other: "calendar" };

async function load(from: string, to: string, tz: string) {
  const { supabase } = await requireUser();
  const startISO = localToISO(from, "00:00", tz);
  const endISO = localToISO(addDays(to, 1), "00:00", tz);
  const [ev, dl] = await Promise.all([
    supabase.from("oki_events").select("*").lt("starts_at", endISO).or(`repeat.eq.weekly,starts_at.gte.${startISO}`),
    supabase.from("oki_deadlines").select("*").gte("due_at", startISO).lt("due_at", endISO),
  ]);
  return buildItems({ events: (ev.data ?? []) as CalEvent[], deadlines: (dl.data ?? []) as Deadline[], fromKey: from, toKey: to, tz });
}

function Item({ item, modules, tz }: { item: CalItem; modules: Awaited<ReturnType<typeof getModules>>; tz: string }) {
  const mod = moduleName(modules, item.moduleId);
  return (
    <CRow
      href={item.href}
      icon={ICON[item.kind]}
      title={item.title}
      meta={[mod, KIND_LABEL[item.kind], item.allDay ? null : timeLabel(item.startsAt, tz)].filter(Boolean).join(" · ")}
    />
  );
}

export default async function CalendarPage(props: PageProps<"/calendar">) {
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const tz = await getTz();
  const now = new Date();
  const today = dayKey(now, tz);
  const view = one(sp.view) === "agenda" ? "agenda" : "month";
  const modules = await getModules();

  const actions = (
    <FloatingActions>
      <ButtonLink href="/calendar/new" variant="secondary">
        Add event
      </ButtonLink>
      <ButtonLink href="/calendar/import" variant="secondary">
        + Import
      </ButtonLink>
    </FloatingActions>
  );

  if (view === "agenda") {
    const f = one(sp.filter);
    const filter: CalFilter = f === "class" || f === "deadline" || f === "exam" ? f : "all";
    const all = await load(today, addDays(today, 29), tz);
    const items = all.filter((i) => (filter === "all" ? true : i.kind === filter)).filter((i) => i.kind === "deadline" || new Date(i.endsAt ?? i.startsAt) >= now || i.day > today);
    const groups = groupByDay(items);
    return (
      <div className="max-w-[1104px] pt-1">
        <PageHeader title="Calendar" />
        <div className="mb-5 flex flex-wrap items-center gap-6">
          <ViewSwitch view="agenda" month={today.slice(0, 7)} day={today} />
          <FilterChips value={filter} />
        </div>
        <div className="max-w-[728px]">
          {groups.length === 0 ? (
            <CEmpty
              icon="calendar"
              title={filter === "all" ? "Nothing in the next 30 days" : `No ${filter === "class" ? "classes" : filter === "exam" ? "exams" : "deadlines"} in the next 30 days`}
              body="Add an event, or import your timetable and deadlines."
              action={
                <div className="flex gap-3">
                  <CButtonLink href="/calendar/new" size="sm" variant="secondary">
                    Add event
                  </CButtonLink>
                  <CButtonLink href="/calendar/import" size="sm" variant="outline">
                    Import schedule
                  </CButtonLink>
                </div>
              }
            />
          ) : (
            groups.map((g) => (
              <section key={g.day} aria-label={dayHeading(g.items[0].startsAt, tz)} className="mb-4">
                <h2 className="section-label mb-[10px]">{g.day === today ? "Today · " : ""}{dayHeading(g.items[0].startsAt, tz)}</h2>
                <div className="flex flex-col gap-2">
                  {g.items.map((i) => (
                    <Item key={i.key} item={i} modules={modules} tz={tz} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
        {actions}
      </div>
    );
  }

  // Month view
  const dayParam = one(sp.day);
  const { year, month0 } = parseMonth(one(sp.month), isDayKey(dayParam) ? dayParam : today);
  const monthKey = monthParam(year, month0);
  const weeks = monthGrid(year, month0);
  const gridFrom = weeks[0][0].day;
  const gridTo = weeks[weeks.length - 1][6].day;
  const selected = isDayKey(dayParam) && dayParam.slice(0, 7) === monthKey ? dayParam : today.slice(0, 7) === monthKey ? today : `${monthKey}-01`;
  const listTo = addDays(selected, 6);
  const items = await load(gridFrom, gridTo > listTo ? gridTo : listTo, tz);
  const byDay = new Map<string, CalItem[]>();
  for (const i of items) byDay.set(i.day, [...(byDay.get(i.day) ?? []), i]);
  const upcoming = groupByDay(items.filter((i) => i.day >= selected && i.day <= listTo));
  const prev = shiftMonth(year, month0, -1);
  const next = shiftMonth(year, month0, 1);
  const selectedHasItems = (byDay.get(selected)?.length ?? 0) > 0;

  return (
    <div className="max-w-[1104px] pt-1">
      <PageHeader title="Calendar" />
      <div className="mb-5">
        <ViewSwitch view="month" month={monthKey} day={selected} />
      </div>
      <div className="grid grid-cols-[728px_1fr] gap-6">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-ink" aria-live="polite">
              {monthLabel(year, month0)}
            </h2>
            <div className="flex gap-2">
              <ButtonLink size="sm" variant="outline" href={`/calendar?month=${monthParam(prev.year, prev.month0)}`}>
                Prev
              </ButtonLink>
              <ButtonLink size="sm" variant="outline" href="/calendar">
                Today
              </ButtonLink>
              <ButtonLink size="sm" variant="outline" href={`/calendar?month=${monthParam(next.year, next.month0)}`}>
                Next
              </ButtonLink>
            </div>
          </div>
          <div className="overflow-hidden rounded-[22px] border-[1.25px] border-line bg-surface">
            <div className="grid grid-cols-7 border-b border-line bg-tint-2">
              {WEEKDAYS.map((w) => (
                <div key={w} className="px-3 py-2 text-[11px] font-bold text-muted">
                  {w}
                </div>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className={cx("grid grid-cols-7", wi < weeks.length - 1 && "border-b border-line")}>
                {week.map((c, ci) => {
                  const n = byDay.get(c.day)?.length ?? 0;
                  const isSel = c.day === selected;
                  const label = `${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${c.day}T00:00:00Z`))}, ${n ? `${n} item${n === 1 ? "" : "s"}` : "nothing scheduled"}${isSel ? ", selected" : ""}`;
                  return (
                    <Link
                      key={c.day}
                      href={`/calendar?month=${c.day.slice(0, 7)}&day=${c.day}`}
                      aria-label={label}
                      aria-current={c.day === today ? "date" : undefined}
                      className={cx(
                        "relative flex h-[70px] flex-col justify-between px-3 pb-3 pt-2.5 text-[12px] transition-colors hover:bg-tint-2",
                        ci < 6 && "border-r border-line",
                        isSel && "z-10 rounded-[8px] ring-2 ring-inset ring-accent-strong",
                        c.inMonth ? "text-ink" : "text-muted/60",
                        (isSel || c.day === today) && "font-bold",
                      )}
                    >
                      <span>{Number(c.day.slice(8))}</span>
                      {n ? <span aria-hidden className="size-2 rounded-full bg-accent-strong" /> : <span />}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="pt-[44px]">
          {!selectedHasItems ? (
            <p className="mb-4 text-[13px] text-muted">Nothing on {dayLabel(localToISO(selected, "12:00", tz), tz)}.</p>
          ) : null}
          {upcoming.length === 0 ? (
            <CEmpty
              icon="calendar"
              title="Nothing in the next week"
              body="Add an event, or import your timetable and deadlines."
              action={
                <CButtonLink href="/calendar/new" size="sm" variant="secondary">
                  Add event
                </CButtonLink>
              }
            />
          ) : (
            upcoming.map((g) => (
              <section key={g.day} aria-label={dayHeading(g.items[0].startsAt, tz)} className="mb-4">
                <h2 className="section-label mb-[10px]">{dayHeading(g.items[0].startsAt, tz)}</h2>
                <div className="flex flex-col gap-2">
                  {g.items.map((i) => (
                    <Item key={i.key} item={i} modules={modules} tz={tz} />
                  ))}
                </div>
              </section>
            ))
          )}
          <Link href="/calendar?view=agenda" className="inline-flex min-h-[44px] items-center text-[13px] font-bold text-accent-ink underline underline-offset-2">
            See the next 30 days
          </Link>
        </div>
      </div>
      {actions}
    </div>
  );
}
