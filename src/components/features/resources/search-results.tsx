"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarDays, ClipboardList, FileText, Link2, Search, StickyNote, type LucideIcon } from "lucide-react";
import { Chip, EmptyState, ErrorState, IconTile, SectionLabel, cx } from "@/components/ui";
import { splitMatches } from "@/lib/search";

export type Hit = {
  type: "deadline" | "event" | "brief" | "file" | "journal";
  id: string;
  title: string;
  meta: string;
  snippet: string | null;
  href: string;
  fileKind?: "file" | "link" | "note";
};

const GROUPS: { type: Hit["type"]; label: string; icon: LucideIcon }[] = [
  { type: "deadline", label: "Deadlines", icon: ClipboardList },
  { type: "event", label: "Events", icon: CalendarDays },
  { type: "brief", label: "Briefs", icon: FileText },
  { type: "file", label: "Files", icon: FileText },
  { type: "journal", label: "Journals", icon: BookOpen },
];

function Marked({ text, q }: { text: string; q: string }) {
  return (
    <>
      {splitMatches(text, q).map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-[3px] bg-accent px-[2px] text-ink">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function SearchResults({ q, rawQuery, hits, failed, type }: { q: string; rawQuery: string; hits: Hit[]; failed: boolean; type: string }) {
  const router = useRouter();
  const [value, setValue] = useState(rawQuery);
  const active = GROUPS.some((g) => g.type === type) ? type : "all";
  const counts = Object.fromEntries(GROUPS.map((g) => [g.type, hits.filter((h) => h.type === g.type).length]));

  const go = (nextType: string, nextQ = q) => {
    const p = new URLSearchParams();
    if (nextQ) p.set("q", nextQ);
    if (nextType !== "all") p.set("type", nextType);
    router.push(`/search${p.size ? `?${p}` : ""}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(active, value.trim());
        }}
      >
        <label htmlFor="search-q" className="sr-only">
          Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="search-q"
            name="q"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus={!q}
            placeholder="Search deadlines, files, journals"
            className="h-12 w-full rounded-full border-[1.25px] border-line bg-surface pl-12 pr-5 text-[14px] text-ink outline-none transition-colors placeholder:text-muted hover:border-accent-line focus:border-accent-strong focus-visible:outline-2 focus-visible:outline-accent-strong/40"
          />
        </div>
      </form>

      {q ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter results">
          <Chip selected={active === "all"} onClick={() => go("all")}>
            All {hits.length}
          </Chip>
          {GROUPS.filter((g) => counts[g.type] > 0 || active === g.type).map((g) => (
            <Chip key={g.type} selected={active === g.type} onClick={() => go(g.type)}>
              {g.label} {counts[g.type]}
            </Chip>
          ))}
        </div>
      ) : null}

      {failed ? <ErrorState problem="Some results couldn't be loaded." fix="Check your connection and search again." onRetry={() => router.refresh()} /> : null}

      {q && !hits.length && !failed ? (
        <EmptyState
          icon={Search}
          title={`Nothing found for “${q}”`}
          body="Try a shorter word, check the spelling, or search for a course or assignment name. Files without readable text are only found by name."
          action={
            <div className="flex flex-wrap gap-2">
              <Link href="/resources/new" className="inline-flex min-h-[44px] items-center text-[13px] font-bold text-ink underline underline-offset-2">
                Add a resource
              </Link>
              <Link href="/calendar/import" className="inline-flex min-h-[44px] items-center pl-3 text-[13px] font-bold text-ink underline underline-offset-2">
                Import dates
              </Link>
            </div>
          }
        />
      ) : null}

      {GROUPS.filter((g) => (active === "all" || active === g.type) && counts[g.type] > 0).map((g) => (
        <section key={g.type} aria-label={g.label}>
          <SectionLabel>
            {g.label} ({counts[g.type]})
          </SectionLabel>
          <ul className="flex flex-col gap-2">
            {hits
              .filter((h) => h.type === g.type)
              .map((h) => {
                const Icon = h.fileKind === "link" ? Link2 : h.fileKind === "note" ? StickyNote : g.icon;
                return (
                  <li key={`${h.type}-${h.id}`}>
                    <Link
                      href={h.href}
                      className={cx("flex min-h-[60px] w-full items-center gap-[14px] rounded-[30px] border-[1.25px] border-line bg-surface py-[10px] pl-[11px] pr-5 transition-colors duration-150 hover:bg-tint-2 active:bg-tint")}
                    >
                      <IconTile icon={Icon} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-bold leading-[18px] text-ink">
                          <Marked text={h.title} q={q} />
                        </span>
                        <span className="mt-[3px] block truncate text-[12px] font-medium leading-[16px] text-muted">{h.meta}</span>
                        {h.snippet ? (
                          <span className="mt-[2px] block truncate text-[12px] leading-[16px] text-muted">
                            <Marked text={h.snippet} q={q} />
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
