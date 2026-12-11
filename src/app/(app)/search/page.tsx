import type { Metadata } from "next";
import { Search } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { getModules, moduleName } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import { dateLabel } from "@/lib/format";
import { cleanQuery, snippet } from "@/lib/search";
import { EmptyState, PageHeader } from "@/components/ui";
import { SearchResults, type Hit } from "@/components/features/resources/search-results";

export const metadata: Metadata = { title: "Search · Okidesk" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const LIMIT = 15;

export default async function SearchPage(props: PageProps<"/search">) {
  const sp = await props.searchParams;
  const raw = (one(sp.q) ?? "").slice(0, 200);
  const q = cleanQuery(raw);
  const { supabase } = await requireUser();
  const tz = await getTz();
  const modules = await getModules();

  const hits: Hit[] = [];
  let failed = false;

  if (q) {
    const like = `%${q}%`;
    const [dl, ev, br, fl, jr] = await Promise.all([
      supabase.from("oki_deadlines").select("id,title,notes,due_at,module_id,status").or(`title.ilike.${like},notes.ilike.${like}`).order("due_at", { ascending: false }).limit(LIMIT),
      supabase.from("oki_events").select("id,title,notes,location,starts_at,module_id").or(`title.ilike.${like},notes.ilike.${like},location.ilike.${like}`).order("starts_at", { ascending: false }).limit(LIMIT),
      supabase.from("oki_briefs").select("id,title,body,deadline_id,module_id,updated_at").or(`title.ilike.${like},body.ilike.${like}`).limit(LIMIT),
      supabase.from("oki_files").select("id,name,kind,url,text_content,module_id,created_at,is_draft").or(`name.ilike.${like},text_content.ilike.${like}`).order("created_at", { ascending: false }).limit(LIMIT),
      supabase.from("oki_journals").select("id,title,plain_text,module_id,visibility,user_id,owner_name,updated_at").or(`title.ilike.${like},plain_text.ilike.${like}`).order("updated_at", { ascending: false }).limit(LIMIT),
    ]);
    failed = [dl, ev, br, fl, jr].some((r) => r.error);
    for (const d of dl.data ?? []) hits.push({ type: "deadline", id: d.id, title: d.title, meta: [moduleName(modules, d.module_id), `Due ${dateLabel(d.due_at, tz)}`, d.status === "done" ? "Done" : null].filter(Boolean).join(" · "), snippet: snippet(d.notes, q), href: `/briefs/${d.id}` });
    for (const e of ev.data ?? []) hits.push({ type: "event", id: e.id, title: e.title, meta: [moduleName(modules, e.module_id), dateLabel(e.starts_at, tz), e.location].filter(Boolean).join(" · "), snippet: snippet(e.notes, q), href: `/calendar/events/${e.id}` });
    for (const b of br.data ?? []) hits.push({ type: "brief", id: b.id, title: b.title, meta: [moduleName(modules, b.module_id), "Brief"].filter(Boolean).join(" · "), snippet: snippet(b.body, q), href: b.deadline_id ? `/briefs/${b.deadline_id}` : "/resources" });
    for (const f of fl.data ?? []) hits.push({ type: "file", id: f.id, title: f.name, meta: [moduleName(modules, f.module_id), f.kind === "link" ? "Link" : f.kind === "note" ? "Note" : "File", dateLabel(f.created_at, tz)].filter(Boolean).join(" · "), snippet: snippet(f.text_content, q), href: `/resources?open=${f.id}`, fileKind: f.kind });
    for (const j of jr.data ?? []) hits.push({ type: "journal", id: j.id, title: j.title, meta: ["Journal", j.visibility === "shared" ? "Shared" : "Private", `Updated ${dateLabel(j.updated_at, tz)}`].join(" · "), snippet: snippet(j.plain_text, q), href: `/journals/${j.id}` });
  }

  return (
    <>
      <PageHeader title="Search" back={{ href: "/resources", label: "Resources" }} />
      <div className="max-w-[728px]">
        <SearchResults q={q} rawQuery={raw} hits={hits} failed={failed} type={(one(sp.type) ?? "all")} />
        {!q ? (
          <EmptyState icon={Search} title="Search everything" body="Type a word to search deadlines, events, briefs, files and journals. Files are searched by name and by the text inside them." />
        ) : null}
      </div>
    </>
  );
}
