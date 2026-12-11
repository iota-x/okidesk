"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Chip, EmptyState, Row, SectionLabel, StatusPill } from "@/components/ui";
import { dateLabel } from "@/lib/format";
import { FILTERS, iconFor, kindLabel, type DeadlineOpt, type FilterKey, type ModuleOpt, type ResourceVM } from "./shared";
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
  const [selected, setSelected] = useState<string | null>(openId && files.some((f) => f.id === openId) ? openId : null);

  const go = (nextFilter: FilterKey, nextModule: string | null) => {
    const p = new URLSearchParams();
    if (nextFilter !== "all") p.set("filter", nextFilter);
    if (nextModule) p.set("module", nextModule);
    router.push(`/resources${p.size ? `?${p}` : ""}`);
  };

  const shown = useMemo(() => {
    let list = files;
    if (moduleId) list = list.filter((f) => f.module_id === moduleId);
    if (filter === "drafts") list = list.filter((f) => f.is_draft);
    else list = list.filter((f) => !f.is_draft);
    if (filter === "links") list = list.filter((f) => f.kind === "link");
    if (filter === "notes") list = list.filter((f) => f.kind === "note");
    if (filter === "recent") {
      const cutoff = Date.now() - 14 * 86400_000;
      list = list.filter((f) => new Date(f.created_at).getTime() >= cutoff).slice(0, 20);
    }
    return list;
  }, [files, filter, moduleId]);

  const draftCount = files.filter((f) => f.is_draft).length;
  const modName = (id: string | null) => modules.find((m) => m.id === id)?.name ?? null;
  const current = files.find((f) => f.id === selected) ?? null;

  const meta = (f: ResourceVM) => [modName(f.module_id) ?? (f.is_draft ? "Not saved yet" : "No course"), kindLabel(f), dateLabel(f.created_at, tz)].join(" · ");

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

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {FILTERS.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => go(f.key, moduleId)}>
            {f.label}
            {f.key === "drafts" && draftCount ? ` (${draftCount})` : ""}
          </Chip>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by course">
        <Chip selected={!moduleId} onClick={() => go(filter, null)}>
          All courses
        </Chip>
        {modules.map((m) => (
          <Chip key={m.id} selected={moduleId === m.id} onClick={() => go(filter, m.id)}>
            {m.name}
          </Chip>
        ))}
      </div>

      <SectionLabel>{filter === "drafts" ? `Drafts (${shown.length})` : filter === "recent" ? "Last 14 days" : `${shown.length} ${shown.length === 1 ? "item" : "items"}`}</SectionLabel>
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
          {shown.map((f) => (
            <li key={f.id}>
              <Row
                icon={iconFor(f)}
                title={f.name}
                meta={meta(f)}
                badge={f.is_draft ? <StatusPill tone="warn">Draft</StatusPill> : undefined}
                onClick={() => setSelected(f.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Search}
          title={filter === "drafts" ? "No drafts" : "Nothing here"}
          body={filter === "drafts" ? "Items you share from your phone wait here until you save them." : "No resources match these filters. Clear a filter to see more."}
        />
      )}

      <p className="mt-8 text-[12px] text-muted">Install Okidesk to save from your phone&apos;s share sheet.</p>

      {current ? (
        <ResourceDetail key={current.id} file={current} modules={modules} deadlines={deadlines} tz={tz} onClose={() => setSelected(null)} />
      ) : null}
    </div>
  );
}
