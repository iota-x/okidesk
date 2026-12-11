"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Chip, EmptyState, Row, SectionLabel, StatusPill } from "@/components/ui";
import { dateLabel } from "@/lib/format";
import { FILTERS, iconFor, isPdf, kindLabel, type DeadlineOpt, type FilterKey, type ModuleOpt, type ResourceVM } from "./shared";
import { ResourceDetail } from "./resource-detail";

export function ResourcesView({
  files,
  modules,
  deadlines,
  filter,
  moduleId,
  openId,
  tz,
}: {
  files: ResourceVM[];
  modules: ModuleOpt[];
  deadlines: DeadlineOpt[];
  filter: FilterKey;
  moduleId: string | null;
  openId: string | null;
  tz: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<{ id: string; tag: boolean } | null>(openId && files.some((f) => f.id === openId) ? { id: openId, tag: false } : null);

  const go = (nextFilter: FilterKey, nextModule: string | null) => {
    const p = new URLSearchParams();
    if (nextFilter !== "all") p.set("filter", nextFilter);
    if (nextModule) p.set("module", nextModule);
    router.push(`/resources${p.size ? `?${p}` : ""}`);
  };

  const filtered = filter !== "all" || moduleId !== null;
  const modName = (id: string | null) => modules.find((m) => m.id === id)?.name ?? null;

  const shown = useMemo(() => {
    let list = files;
    if (moduleId) list = list.filter((f) => f.module_id === moduleId);
    if (filter === "drafts") list = list.filter((f) => f.is_draft);
    else list = list.filter((f) => !f.is_draft || f.module_id === null);
    if (filter === "brief") list = list.filter((f) => f.isBrief);
    if (filter === "pdf") list = list.filter((f) => f.kind === "file" && isPdf(f));
    if (filter === "links") list = list.filter((f) => f.kind === "link");
    if (filter === "notes") list = list.filter((f) => f.kind === "note");
    if (filter === "recent") list = list.slice(0, 12);
    return list;
  }, [files, filter, moduleId]);

  const inbox = files.filter((f) => f.module_id === null);
  const pinned = files.filter((f) => f.isBrief && !f.is_draft);
  const recent = files.filter((f) => f.module_id !== null && !f.is_draft).slice(0, 5);
  const current = files.find((f) => f.id === selected?.id) ?? null;

  const meta = (f: ResourceVM) => [modName(f.module_id) ?? "No course", kindLabel(f), dateLabel(f.created_at, tz)].join(" · ");
  const row = (f: ResourceVM, metaText: string, tag = false) => (
    <li key={f.id}>
      <Row icon={iconFor(f)} title={f.name} meta={metaText} onClick={() => setSelected({ id: f.id, tag })} />
    </li>
  );
  const muted = (text: string) => <p className="rounded-[22px] border-[1.25px] border-dashed border-line px-5 py-4 text-[13px] text-muted">{text}</p>;

  return (
    <div className="max-w-[1104px]">
      <form action="/search" role="search" className="mb-5">
        <label htmlFor="res-search" className="sr-only">
          Search files, links and courses
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="res-search"
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search files, links, courses"
            className="h-11 w-full rounded-full border-[1.25px] border-line bg-surface pl-12 pr-5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted hover:border-accent-line focus:border-accent-strong focus-visible:outline-2 focus-visible:outline-accent-strong/40"
          />
        </div>
      </form>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {FILTERS.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => go(f.key, moduleId)}>
            {f.label}
          </Chip>
        ))}
      </div>

      {filtered ? (
        <>
          <SectionLabel
            action={
              <Link href="/resources" className="inline-flex min-h-[44px] items-center text-[12px] font-bold text-ink underline underline-offset-2">
                Clear filters
              </Link>
            }
          >
            {moduleId ? `${modName(moduleId) ?? "Course"} · ` : ""}
            {shown.length} {shown.length === 1 ? "item" : "items"}
          </SectionLabel>
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by course">
            <Chip selected={!moduleId} onClick={() => go(filter, null)}>
              All
            </Chip>
            {modules.map((m) => (
              <Chip key={m.id} selected={moduleId === m.id} onClick={() => go(filter, m.id)}>
                {m.name}
              </Chip>
            ))}
          </div>
          {shown.length ? (
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
              {shown.map((f) => (
                <li key={f.id}>
                  <Row icon={iconFor(f)} title={f.name} meta={meta(f)} badge={f.is_draft ? <StatusPill tone="warn">Draft</StatusPill> : undefined} onClick={() => setSelected({ id: f.id, tag: false })} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Search} title="Nothing here" body="No resources match these filters." action={<Link href="/resources" className="inline-flex min-h-[44px] items-center text-[13px] font-bold text-ink underline underline-offset-2">Clear filters</Link>} />
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-x-6 gap-y-6">
          <div className="flex flex-col gap-6">
            <section aria-label="Inbox">
              <SectionLabel>Inbox ({inbox.length})</SectionLabel>
              {inbox.length ? (
                <ul className="flex flex-col gap-2">
                  {inbox.map((f) => row(f, `${f.tags.includes("shared") ? "Shared from phone" : `Added ${dateLabel(f.created_at, tz)}`} · Tag a course`, true))}
                </ul>
              ) : (
                muted("Nothing new: shared files land here")
              )}
            </section>
            <section aria-label="Pinned">
              <SectionLabel>Pinned</SectionLabel>
              {pinned.length ? <ul className="flex flex-col gap-2">{pinned.map((f) => row(f, `Brief · ${modName(f.module_id) ?? "No course"}`))}</ul> : muted("No briefs yet: mark a file as a brief to pin it here")}
            </section>
          </div>
          <div className="flex flex-col gap-6">
            <section aria-label="Recent">
              <SectionLabel>Recent</SectionLabel>
              {recent.length ? <ul className="flex flex-col gap-2">{recent.map((f) => row(f, modName(f.module_id) ?? ""))}</ul> : muted("Nothing recent: files you tag with a course show up here")}
            </section>
            <section aria-label="Courses">
              <SectionLabel>Courses</SectionLabel>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by course">
                <Chip selected>All</Chip>
                {modules.map((m) => (
                  <Chip key={m.id} onClick={() => go("all", m.id)}>
                    {m.name}
                  </Chip>
                ))}
                <Link href="/home" aria-label="Add course" className="inline-flex size-11 items-center justify-center rounded-full border-[1.25px] border-line bg-surface text-ink transition-colors hover:bg-tint-2 active:bg-tint">
                  <Plus className="size-4" strokeWidth={2} aria-hidden />
                </Link>
              </div>
            </section>
          </div>
        </div>
      )}

      <p className="mt-8 text-[12px] text-muted">Install Okidesk to save from your phone&apos;s share sheet.</p>

      {current ? (
        <ResourceDetail key={current.id} file={current} modules={modules} deadlines={deadlines} tz={tz} focusModule={selected?.tag} onClose={() => setSelected(null)} />
      ) : null}
    </div>
  );
}
