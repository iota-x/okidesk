import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChatPanel } from "@/components/features/ai/chat-panel";
import type { ChipKey } from "@/components/features/ai/mode-chips";
import { aiConfigured } from "@/lib/ai/model";
import { requireUser } from "@/lib/supabase/server";
import type { ChatThread, Message } from "@/lib/types";

export const metadata: Metadata = { title: "AI Chat · Okidesk" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHIP: Record<string, ChipKey> = { chat: "chat", journal: "chat", summarize: "summarize", find: "find", doubts: "doubts", companion: "companion" };

export default async function ThreadPage(props: PageProps<"/ai/[threadId]">) {
  const { threadId } = await props.params;
  if (!UUID.test(threadId)) notFound();
  const { supabase } = await requireUser();
  const { data: t } = await supabase.from("oki_chat_threads").select("*").eq("id", threadId).maybeSingle();
  if (!t) notFound();
  const thread = t as ChatThread;
  const { data: msgs } = await supabase.from("oki_messages").select("*").eq("thread_id", threadId).order("created_at");
  return (
    <ChatPanel
      key={thread.id}
      threadId={thread.id}
      initialMessages={(msgs ?? []) as Message[]}
      mode={thread.mode}
      context={thread.context}
      activeChip={CHIP[thread.mode] ?? "chat"}
      variant={thread.mode === "find" ? "find" : "chat"}
      aiReady={aiConfigured()}
    />
  );
}
