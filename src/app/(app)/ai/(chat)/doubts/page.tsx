import { normalizeSettings } from "@/lib/ai/settings";
import type { Metadata } from "next";
import { DoubtsView } from "@/components/features/ai/doubts-view";
import { aiConfigured } from "@/lib/ai/model";
import { getModules, getProfile } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Answer doubts · Okidesk" };

export default async function DoubtsPage() {
  const { supabase } = await requireUser();
  const [profile, modules] = await Promise.all([getProfile(), getModules()]);
  const { data: files } = await supabase.from("oki_files").select("id,name,module_id,kind").not("text_content", "is", null).order("created_at", { ascending: false }).limit(100);
  return <DoubtsView modules={modules.map((m) => ({ id: m.id, name: m.name }))} files={files ?? []} filesOn={normalizeSettings(profile.ai_settings).use_files} aiReady={aiConfigured()} />;
}
