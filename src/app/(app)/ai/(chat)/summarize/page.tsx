import { normalizeSettings } from "@/lib/ai/settings";
import type { Metadata } from "next";
import { SummarizeView } from "@/components/features/ai/summarize-view";
import { aiConfigured } from "@/lib/ai/model";
import { getProfile } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Summarise · Okidesk" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SummarizePage(props: PageProps<"/ai/summarize">) {
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const [{ data: briefs }, { data: files }] = await Promise.all([
    supabase.from("oki_briefs").select("id,title").order("updated_at", { ascending: false }),
    supabase.from("oki_files").select("id,name").not("text_content", "is", null).order("created_at", { ascending: false }).limit(100),
  ]);
  const b = one(sp.brief);
  const f = one(sp.file);
  const initial = b && UUID.test(b) ? { kind: "brief" as const, id: b } : f && UUID.test(f) ? { kind: "file" as const, id: f } : null;
  return <SummarizeView briefs={briefs ?? []} files={files ?? []} filesOn={normalizeSettings(profile.ai_settings).use_files} initial={initial} aiReady={aiConfigured()} />;
}
