"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Settings2 } from "lucide-react";
import { ButtonLink, Chip, ErrorState } from "@/components/ui";
import type { ChatMode, Message } from "@/lib/types";
import { Composer } from "./composer";
import { MessageView, Typing } from "./message-view";
import { ModeChips, type ChipKey } from "./mode-chips";
import { AssistantNote, PanelFrame } from "./panel-frame";
import { useChat, type ChatError } from "./use-chat";
import { UnsavedNote, useSaveHistory } from "./history-context";

const FIX: Record<string, string> = {
  ai_down: "Press Try again in a minute. Nothing you wrote was lost.",
  rate_limited: "You can keep chatting once the 10 minutes are up.",
  not_configured: "Nothing is wrong with your data. The assistant needs a Gemini API key on the server.",
  network: "Check your connection, then press Try again.",
  signed_out: "Sign in again, then come back to this chat.",
};
const NEEDS_SETTINGS = new Set(["journals_off", "files_off", "companion_off"]);

export function ChatErrorBlock({ error, onRetry }: { error: ChatError; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorState
        title="The assistant could not answer"
        problem={error.message}
        fix={error.code && FIX[error.code] ? FIX[error.code] : NEEDS_SETTINGS.has(error.code ?? "") ? "You choose what the assistant can read." : "Try again. If it keeps failing, reload the page."}
        onRetry={error.code && NEEDS_SETTINGS.has(error.code) ? undefined : onRetry}
      />
      {error.code && NEEDS_SETTINGS.has(error.code) ? <ButtonLink href="/ai/settings" icon={Settings2}>Open AI settings</ButtonLink> : null}
    </div>
  );
}

export type ChatPanelProps = {
  threadId: string | null;
  initialMessages: Message[];
  mode: ChatMode;
  context?: Record<string, string> | null;
  activeChip: ChipKey;
  /** how the assistant's sources are shown */
  variant?: "chat" | "find";
  /** every message starts its own thread (Find) */
  newThreadEachTime?: boolean;
  /** swap the URL to /ai/<id> after the first answer (plain chat only) */
  syncUrl?: boolean;
  placeholder?: string;
  /** shown above the message list while it is empty; may be a function to get at send() */
  intro?: ReactNode | ((api: { send: (t: string) => Promise<boolean>; sending: boolean }) => ReactNode);
  suggestions?: string[];
  /** extra controls between the messages and the chips (e.g. the doubts picker) */
  above?: ReactNode;
  /** replaces messages and composer, e.g. when companion mode is off */
  blocked?: ReactNode;
  aiReady?: boolean;
  /** send this message once when the panel opens empty (companion check-in) */
  autoStart?: string;
  /** changing this resets the conversation (doubts: module changed) */
  resetKey?: string;
};

export function ChatPanel(p: ChatPanelProps) {
  const saveHistory = useSaveHistory();
  const router = useRouter();
  const chat = useChat({
    initialThreadId: p.threadId,
    initialMessages: p.initialMessages,
    mode: p.mode,
    context: p.context,
    newThreadEachTime: p.newThreadEachTime,
    onThread: (t, isNew) => {
      if (isNew && p.syncUrl) window.history.replaceState(null, "", `/ai/${t.id}`);
      router.refresh(); // the thread list lives in the layout
    },
  });
  const end = useRef<HTMLDivElement>(null);
  const [lastText, setLastText] = useState("");
  const { reset } = chat;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length, chat.sending, chat.error]);
  const first = useRef(p.resetKey);
  useEffect(() => {
    if (first.current !== p.resetKey) {
      first.current = p.resetKey;
      reset();
    }
  }, [p.resetKey, reset]);

  const [draft, setDraft] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (p.autoStart && !started.current && p.aiReady !== false && saveHistory && chat.messages.length === 0) {
      started.current = true;
      void chat.send(p.autoStart);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const send = async (t: string) => {
    setLastText(t);
    const ok = await chat.send(t);
    if (!ok) setDraft((cur) => cur || t); // give the text back so nothing is lost
    return ok;
  };
  const retry = async () => {
    setDraft("");
    await send(lastText);
  };
  const empty = chat.messages.length === 0 && !chat.sending;

  return (
    <PanelFrame>
      {p.blocked ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{p.blocked}</div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" aria-live="polite" aria-relevant="additions">
            <div className="flex flex-col gap-4">
              {p.aiReady === false ? <ErrorState problem="The assistant is not set up on this server (no Gemini API key)." fix="Ask the person who runs Okidesk to add GEMINI_API_KEY, then reload." /> : null}
              {empty
                ? typeof p.intro === "function"
                  ? p.intro({ send, sending: chat.sending })
                  : (p.intro ?? <AssistantNote>Hi. I can summarise your notes, find files and dates, or just chat. I only use what is saved in Okidesk.</AssistantNote>)
                : null}
              {empty && p.suggestions?.length ? (
                <div className="ml-[40px] flex flex-wrap gap-2" role="group" aria-label="Suggested questions">
                  {p.suggestions.map((s) => (
                    <Chip key={s} onClick={() => void send(s)} disabled={chat.sending}>
                      {s}
                    </Chip>
                  ))}
                </div>
              ) : null}
              {chat.messages.map((m) => (
                <MessageView key={m.id} m={m} variant={p.variant} />
              ))}
              {chat.sending ? <Typing /> : null}
              {chat.error ? <ChatErrorBlock error={chat.error} onRetry={lastText ? () => void retry() : undefined} /> : null}
              <div ref={end} />
            </div>
          </div>
          {p.above ? <div className="px-5 pb-3">{p.above}</div> : null}
          <footer className="flex flex-col gap-3 px-5 pb-5">
            {!saveHistory && chat.threadId === null ? <UnsavedNote /> : null}
            <ModeChips active={p.activeChip} />
            <Composer value={draft} onChange={setDraft} onSend={send} onStop={chat.stop} sending={chat.sending} placeholder={p.placeholder} />
          </footer>
        </>
      )}
    </PanelFrame>
  );
}
