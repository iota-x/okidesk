import type { Metadata } from "next";
import { ChatPanel } from "@/components/features/ai/chat-panel";
import { aiConfigured } from "@/lib/ai/model";

export const metadata: Metadata = { title: "Find files and dates · Okidesk" };

export default function FindPage() {
  return (
    <ChatPanel
      threadId={null}
      initialMessages={[]}
      mode="find"
      activeChip="find"
      variant="find"
      newThreadEachTime
      placeholder="Find a file or a date, e.g. sampling notes, or Essay draft"
      suggestions={["Find my sampling notes", "When is the Midterm exam?", "Find Essay draft and its brief", "What's due next week?"]}
      aiReady={aiConfigured()}
    />
  );
}
