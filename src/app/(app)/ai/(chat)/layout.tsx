import type { ReactNode } from "react";
import { ThreadList, type ThreadItem } from "@/components/features/ai/thread-list";
import { SaveHistoryProvider } from "@/components/features/ai/history-context";
import { normalizeSettings } from "@/lib/ai/settings";
import { requireUser } from "@/lib/supabase/server";

// Figma 21: chat list on the left (flush with the sidebar), chat card on the right.
// The negative margins cancel the app layout's padding so the card is 820px tall at 1440x900.
export default async function AiLayout({ children }: { children: ReactNode }) {
  const { supabase, user } = await requireUser();
  const [{ data: prof }, { data }] = await Promise.all([supabase.from("oki_profiles").select("ai_settings").eq("id", user.id).maybeSingle(),  await supabase.from("oki_chat_threads").select("id,title,mode").neq("mode", "journal").order("updated_at", { ascending: false }).limit(40)]);
  const saveHistory = normalizeSettings(prof?.ai_settings).save_history;
  return (
    <div className="-mb-[88px] -ml-12 -mt-2 flex h-[calc(100vh-80px)] min-h-[560px]">
      <aside className="w-[236px] shrink-0">
        <ThreadList threads={(data ?? []) as ThreadItem[]} />
      </aside>
      <div className="min-w-0 flex-1">
        <SaveHistoryProvider value={saveHistory}>{children}</SaveHistoryProvider>
      </div>
    </div>
  );
}
