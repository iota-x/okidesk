import type { Metadata } from "next";
import { ChatPanel } from "@/components/features/ai/chat-panel";
import { aiConfigured } from "@/lib/ai/model";

export const metadata: Metadata = { title: "AI Chat · Okidesk" };

const SUGGESTIONS = ["What's due this week?", "Summarise my Essay brief", "Make a plan for Prototype review", "Find my sampling notes"];

export default function NewChatPage() {
  return <ChatPanel threadId={null} initialMessages={[]} mode="chat" activeChip="chat" syncUrl suggestions={SUGGESTIONS} aiReady={aiConfigured()} />;
}
