"use client";
import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { NotebookPen, Users, Plus } from "lucide-react";
import { Chip, ButtonLink, Row, Segmented, StatusPill, EmptyState, ErrorState, FloatingActions } from "@/components/ui";

export type JournalItem = {
  id: string;
  title: string;
  moduleId: string | null;
  moduleName: string | null;
  visibility: "private" | "shared";
  mine: boolean;
  ownerName: string | null;
  sharedCount: number;
  role: "viewer" | "editor" | null;
  updated: string;
};

type Tab = "all" | "private" | "shared";
const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "private", label: "Private" },
  { value: "shared", label: "Shared" },
];

export function JournalsList({ items, modules, loadError }: { items: JournalItem[]; modules: { id: string; name: string }[]; loadError: string | null }) {
  const params = useSearchParams();
  const rawTab = params.get("tab");
  const tab: Tab = rawTab === "private" || rawTab === "shared" ? rawTab : "all";
  const moduleId = params.get("module");

  // URL-driven but instant: update the query string without a server round trip.
  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(key, value);
      else next.delete(key);
      const qs = next.toString();
      window.history.pushState(null, "", qs ? `?${qs}` : window.location.pathname);
    },
    [],
  );

  if (loadError) return <ErrorState problem={loadError} fix="Reload the page. If it keeps happening, sign out and back in." />;

  const usedModules = modules.filter((m) => items.some((i) => i.moduleId === m.id));
  const byTab = items.filter((i) => (tab === "private" ? i.mine && i.visibility === "private" : tab === "shared" ? !i.mine || i.visibility === "shared" : true));
  const shown = moduleId ? byTab.filter((i) => i.moduleId === moduleId) : byTab;
  const newHref = moduleId ? `/journals/new?module=${moduleId}` : "/journals/new";

  return (
    <>
      <Segmented label="Show" options={TABS} value={tab} onChange={(v) => setParam("tab", v === "all" ? null : v)} />
      {usedModules.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by module">
          <Chip selected={!moduleId} onClick={() => setParam("module", null)}>
            All modules
          </Chip>
          {usedModules.map((m) => (
            <Chip key={m.id} selected={moduleId === m.id} onClick={() => setParam("module", m.id)}>
              {m.name}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="mt-6" aria-live="polite">
        {shown.length === 0 ? (
          <Empty tab={tab} filtered={Boolean(moduleId) && byTab.length > 0} hasAny={items.length > 0} onClear={() => setParam("module", null)} newHref={newHref} />
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((j) => (
              <li key={j.id}>
                <JournalRow j={j} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <FloatingActions>
        <ButtonLink href={newHref} variant="primary" icon={Plus} className="h-[42px] px-8">
          New entry
        </ButtonLink>
      </FloatingActions>
    </>
  );
}

function JournalRow({ j }: { j: JournalItem }) {
  const bits = [j.mine ? null : `From ${j.ownerName || "a classmate"}`, j.moduleName, `edited ${j.updated}`].filter(Boolean);
  let badge;
  if (!j.mine) badge = <StatusPill tone="accent">{j.role === "editor" ? "Can edit" : "Can view"}</StatusPill>;
  else if (j.visibility === "shared") badge = <StatusPill tone="accent">{j.sharedCount > 0 ? `Shared with ${j.sharedCount}` : "Shared"}</StatusPill>;
  else badge = <StatusPill>Private</StatusPill>;
  return <Row href={`/journals/${j.id}`} icon={j.mine && j.visibility === "private" ? NotebookPen : Users} title={j.title} meta={bits.join(" · ")} badge={badge} />;
}

function Empty({ tab, filtered, hasAny, onClear, newHref }: { tab: Tab; filtered: boolean; hasAny: boolean; onClear: () => void; newHref: string }) {
  const create = (
    <ButtonLink href={newHref} variant="primary" size="sm" icon={Plus}>
      New entry
    </ButtonLink>
  );
  if (filtered)
    return (
      <EmptyState
        icon={NotebookPen}
        title="No entries in this module"
        body="Clear the module filter to see everything in this tab, or start an entry for it."
        action={
          <div className="flex gap-2">
            <Chip onClick={onClear}>Clear filter</Chip>
            {create}
          </div>
        }
      />
    );
  if (tab === "private")
    return <EmptyState icon={NotebookPen} title="No private entries" body="Entries only you can see appear here. Write one for reflections, notes to self or drafts." action={create} />;
  if (tab === "shared")
    return (
      <EmptyState
        icon={Users}
        title="Nothing shared yet"
        body={hasAny ? "Open an entry and press Share to invite a classmate. Entries a classmate shares with you will show up here too." : "Start an entry, then share it with a classmate. Entries shared with you will show up here too."}
        action={create}
      />
    );
  return <EmptyState icon={NotebookPen} title="No journal entries yet" body="Capture what you learned, plan a piece of work or reflect on the week. Entries stay private until you share them." action={create} />;
}
