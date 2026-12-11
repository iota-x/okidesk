import type { Metadata } from "next";
import Link from "next/link";
import { FolderOpen, Plus } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { ButtonLink, EmptyState, ErrorState, FloatingActions, PageHeader } from "@/components/ui";
import { ResourcesView } from "@/components/features/resources/resources-view";
import { FILTER_KEYS, type DeadlineOpt, type FilterKey, type ResourceVM } from "@/components/features/resources/shared";
import type { OkiFile } from "@/lib/types";

export const metadata: Metadata = { title: "Resources · Okidesk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ResourcesPage(props: PageProps<"/resources">) {
  const sp = await props.searchParams;
  const f = one(sp.filter);
  const filter: FilterKey = FILTER_KEYS.includes(f as FilterKey) ? (f as FilterKey) : "all";
  const moduleParam = one(sp.module) ?? null;
  const open = one(sp.open) ?? null;

  const { supabase } = await requireUser();
  const modules = await getModules();
  const tz = await getTz();
  const [files, deadlines, briefs] = await Promise.all([
    supabase.from("oki_files").select("id,name,kind,url,mime,size,module_id,deadline_id,is_draft,created_at,tags,storage_path,text_content").order("created_at", { ascending: false }).limit(300),
    supabase.from("oki_deadlines").select("id,title,module_id").neq("status", "done").order("due_at").limit(100),
    supabase.from("oki_briefs").select("file_id,deadline_id"),
  ]);
  const briefFiles = new Set((briefs.data ?? []).map((b) => b.file_id).filter(Boolean));
  const briefDeadlines = new Set((briefs.data ?? []).map((b) => b.deadline_id).filter(Boolean));

  const header = <PageHeader title="Resources" />;
  if (files.error) {
    return (
      <>
        {header}
        <ErrorState problem="We couldn't load your resources." fix="Check your connection and refresh the page." />
      </>
    );
  }

  const rows: ResourceVM[] = (files.data ?? []).map((r) => {
    const x = r as OkiFile & { storage_path: string | null; text_content: string | null };
    return {
      id: x.id,
      name: x.name,
      kind: x.kind,
      url: x.url,
      mime: x.mime,
      size: x.size,
      module_id: x.module_id,
      deadline_id: x.deadline_id,
      is_draft: x.is_draft,
      created_at: x.created_at,
      tags: x.tags,
      text: (x.text_content ?? "").slice(0, 6000),
      hasFile: Boolean(x.storage_path),
      isBrief: briefFiles.has(x.id) || (x.kind === "note" && !!x.deadline_id && briefDeadlines.has(x.deadline_id)),
    };
  });

  const empty = rows.length === 0;
  return (
    <>
      {header}
      {empty ? (
        <EmptyState
          icon={FolderOpen}
          title="No resources yet"
          body="Upload lecture slides, paste a link or write a note. Anything you add here can be searched and attached to a deadline or submission."
          action={
            <div className="flex gap-3">
              <ButtonLink href="/resources/new" variant="primary">
                Upload a file
              </ButtonLink>
              <ButtonLink href="/resources/new?mode=link" variant="secondary">
                Paste a link
              </ButtonLink>
            </div>
          }
        />
      ) : (
        <ResourcesView
          files={rows}
          modules={modules.filter((m) => !m.archived).map((m) => ({ id: m.id, name: m.name }))}
          deadlines={(deadlines.data ?? []) as DeadlineOpt[]}
          filter={filter}
          moduleId={moduleParam}
          openId={open}
          tz={tz}
        />
      )}
      <FloatingActions>
        <Link href="/resources/new" aria-label="Add resource" className="inline-flex size-11 items-center justify-center rounded-full border-[1.25px] border-accent-line bg-primary-grad text-ink transition-[filter,transform] hover:brightness-[0.97] active:scale-[0.96]">
          <Plus className="size-5" strokeWidth={2.25} aria-hidden />
        </Link>
      </FloatingActions>
    </>
  );
}
