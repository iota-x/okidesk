import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { splitContent, withProposals } from "./proposals";
import { isRateLimited, windowStart } from "./rate-limit";
import type { RunResult, Turn } from "./run";
import type { AiSettings, ChatMode, ChatThread, Message } from "@/lib/types";

export const DEFAULT_AI: AiSettings = { tone: "friendly", length: "short", use_files: true, use_journals: false, companion: false };

export async function authed() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, user: data.user } : null;
}

export async function loadProfile(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("oki_profiles").select("name, ai_settings").eq("id", userId).maybeSingle();
  return { name: (data?.name as string) ?? "", settings: { ...DEFAULT_AI, ...((data?.ai_settings as Partial<AiSettings>) ?? {}) } as AiSettings };
}

/** True when the student already sent the maximum number of messages in the window. */
export async function overLimit(supabase: SupabaseClient, now = new Date()) {
  const { count } = await supabase.from("oki_messages").select("id", { count: "exact", head: true }).eq("role", "user").gte("created_at", windowStart(now).toISOString());
  return isRateLimited(count ?? 0);
}

export function titleFrom(text: string, max = 48) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t || "New chat";
}

export async function loadThread(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from("oki_chat_threads").select("*").eq("id", id).maybeSingle();
  return (data as ChatThread | null) ?? null;
}

/** Last messages of a thread as model turns (action trailers removed). */
export async function loadTurns(supabase: SupabaseClient, threadId: string, limit = 20): Promise<Turn[]> {
  const { data } = await supabase.from("oki_messages").select("role, content").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as Turn[]).reverse().map((m) => ({ role: m.role, content: splitContent(m.content).text }));
}

export async function createThread(supabase: SupabaseClient, userId: string, t: { title: string; mode: ChatMode; context?: Record<string, string> | null }) {
  const { data, error } = await supabase.from("oki_chat_threads").insert({ user_id: userId, title: t.title, mode: t.mode, context: t.context ?? null }).select("*").single();
  if (error || !data) throw new Error(error?.message ?? "could not create thread");
  return data as ChatThread;
}

/** Store the student's message and the assistant's reply, in order. */
export async function saveExchange(supabase: SupabaseClient, userId: string, threadId: string, userText: string, askedAt: Date, result: RunResult): Promise<Message[]> {
  const { data, error } = await supabase
    .from("oki_messages")
    .insert([
      { thread_id: threadId, user_id: userId, role: "user", content: userText, sources: [], created_at: askedAt.toISOString() },
      { thread_id: threadId, user_id: userId, role: "assistant", content: withProposals(result.text, result.proposals), sources: result.sources, created_at: new Date(Math.max(Date.now(), askedAt.getTime() + 5)).toISOString() },
    ])
    .select("*")
    .order("created_at");
  if (error || !data) throw new Error(error?.message ?? "could not save messages");
  await supabase.from("oki_chat_threads").update({ updated_at: new Date().toISOString() }).eq("id", threadId);
  return data as Message[];
}
