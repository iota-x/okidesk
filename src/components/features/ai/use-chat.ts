"use client";
import { useCallback, useRef, useState } from "react";
import type { ChatMode, Message } from "@/lib/types";

export type ChatError = { message: string; code?: string };

// Same wording as AI_DOWN_MESSAGE on the server (that module is server-only).
const DOWN = "The assistant is busy right now (the AI service is overloaded). Try again in a minute. Your data is unchanged.";

type Options = {
  initialThreadId: string | null;
  initialMessages: Message[];
  mode: ChatMode;
  context?: Record<string, string> | null;
  /** start a fresh thread for every message (Find) */
  newThreadEachTime?: boolean;
  endpoint?: string;
  onThread?: (thread: { id: string; title: string; mode: ChatMode }, isNew: boolean) => void;
};

/** Non-streaming chat against /api/ai/chat with optimistic message, stop and retry. */
export function useChat(o: Options) {
  const [messages, setMessages] = useState<Message[]>(o.initialMessages);
  const [threadId, setThreadId] = useState<string | null>(o.initialThreadId);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const tmpId = useRef(0);
  const ctxKey = JSON.stringify(o.context ?? null);

  const send = useCallback(
    async (text: string): Promise<boolean> => {
      const content = text.trim();
      if (!content || sending) return false;
      const id = `tmp-${++tmpId.current}`;
      const optimistic: Message = { id, thread_id: threadId ?? "", user_id: "", role: "user", content, sources: [], created_at: new Date().toISOString() };
      setMessages((m) => [...m, optimistic]);
      setError(null);
      setSending(true);
      const c = new AbortController();
      ctrl.current = c;
      try {
        const res = await fetch(o.endpoint ?? "/api/ai/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: c.signal,
          body: JSON.stringify({ threadId: o.newThreadEachTime ? null : threadId, message: content, mode: o.mode, context: o.context ?? undefined }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.messages) {
          setMessages((m) => m.filter((x) => x.id !== id));
          setError({ message: data?.error ?? (res.status >= 500 ? DOWN : "Something went wrong. Try again."), code: data?.code ?? (res.status >= 500 ? "ai_down" : undefined) });
          return false;
        }
        const saved = data.messages as Message[];
        setMessages((m) => [...m.filter((x) => x.id !== id), ...saved]);
        const isNew = !threadId || Boolean(o.newThreadEachTime);
        if (!o.newThreadEachTime) setThreadId(data.threadId);
        o.onThread?.(data.thread, isNew);
        return true;
      } catch (e) {
        setMessages((m) => m.filter((x) => x.id !== id));
        if ((e as Error).name !== "AbortError") setError({ message: "Could not reach the assistant. Check your connection and try again.", code: "network" });
        return false;
      } finally {
        setSending(false);
        ctrl.current = null;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sending, threadId, o.mode, o.endpoint, o.newThreadEachTime, ctxKey],
  );

  const stop = useCallback(() => ctrl.current?.abort(), []);
  const reset = useCallback(() => {
    setMessages([]);
    setThreadId(null);
    setError(null);
  }, []);

  return { messages, setMessages, threadId, sending, error, setError, send, stop, reset };
}
