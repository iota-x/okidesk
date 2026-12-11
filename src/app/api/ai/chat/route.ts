import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { aiConfigured, AI_DOWN_MESSAGE } from "@/lib/ai/model";
import { authed, createThread, loadProfile, loadThread, loadTurns, overLimit, saveExchange, titleFrom } from "@/lib/ai/persist";
import { RATE_LIMIT_MESSAGE } from "@/lib/ai/rate-limit";
import { runDoubts, runJournal, runWithTools, UserError, type RunResult } from "@/lib/ai/run";
import { DEFAULT_TZ } from "@/lib/format";
import type { ChatMode, Message, Module } from "@/lib/types";

export const maxDuration = 60;

// The proxy treats /api/* as public, so this handler checks the user itself.
const body = z.object({
  threadId: z.string().uuid().nullish(),
  message: z.string().trim().min(1, "Type a message first.").max(4000, "That message is too long. Keep it under 4,000 characters."),
  mode: z.enum(["chat", "find", "doubts", "companion", "journal"]).default("chat"),
  context: z.record(z.string(), z.string()).nullish(),
  /** earlier turns of a chat that is not being saved (the server has no thread to read them from) */
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(20).optional(),
});

const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
const fail = (status: number, error: string, code: string) => json({ error, code }, status);

function tzFrom(req: NextRequest) {
  const c = req.cookies.get("tz")?.value;
  if (!c) return DEFAULT_TZ;
  try {
    const tz = decodeURIComponent(c);
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}

/** Journal panel history: GET /api/ai/chat?journal_id=... */
export async function GET(req: NextRequest) {
  const a = await authed();
  if (!a) return fail(401, "Your session ended. Sign in again to use the assistant.", "signed_out");
  const journalId = req.nextUrl.searchParams.get("journal_id");
  if (!journalId || !z.string().uuid().safeParse(journalId).success) return fail(400, "Missing journal.", "bad_request");
  const { data: thread } = await a.supabase.from("oki_chat_threads").select("id").eq("mode", "journal").eq("context->>journal_id", journalId).order("created_at").limit(1).maybeSingle();
  if (!thread) return json({ threadId: null, messages: [] });
  const { data: messages } = await a.supabase.from("oki_messages").select("*").eq("thread_id", thread.id).order("created_at");
  return json({ threadId: thread.id, messages: messages ?? [] });
}

export async function POST(req: NextRequest) {
  const a = await authed();
  if (!a) return fail(401, "Your session ended. Sign in again to use the assistant.", "signed_out");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "That request was not valid.", "bad_request");
  const { message, context } = parsed.data;
  if (!aiConfigured()) return fail(503, "The assistant is not set up on this server (no Gemini API key). Ask the person who runs Okidesk to add GEMINI_API_KEY.", "not_configured");

  const { supabase, user } = a;
  if (await overLimit(supabase)) return fail(429, RATE_LIMIT_MESSAGE, "rate_limited");

  const profile = await loadProfile(supabase, user.id);
  const tz = tzFrom(req);

  // Resolve the thread (existing, or the journal's own thread, or a new one made after the answer).
  let thread = parsed.data.threadId ? await loadThread(supabase, parsed.data.threadId) : null;
  if (parsed.data.threadId && !thread) return fail(404, "That chat no longer exists. Start a new chat.", "not_found");
  let mode: ChatMode = thread?.mode ?? parsed.data.mode;
  const ctx = thread?.context ?? context ?? null;
  if (!thread && mode === "journal" && ctx?.journal_id) {
    const { data: t } = await supabase.from("oki_chat_threads").select("*").eq("mode", "journal").eq("context->>journal_id", ctx.journal_id).order("created_at").limit(1).maybeSingle();
    if (t) thread = t as typeof thread;
  }
  if (mode === "summarize") mode = "chat"; // follow-ups on a summary use the normal tools


  const askedAt = new Date();
  const prior = thread ? await loadTurns(supabase, thread.id) : (parsed.data.history ?? []);
  const turns = [...prior, { role: "user" as const, content: message }];
  const common = { supabase, tz, settings: profile.settings, userId: user.id, name: profile.name, signal: AbortSignal.any([req.signal, AbortSignal.timeout(50_000)]) };

  let result: RunResult;
  try {
    if (mode === "journal") {
      const jid = ctx?.journal_id;
      if (!jid) return fail(400, "Open a journal entry first, then ask about it.", "bad_request");
      const { data: j } = await supabase.from("oki_journals").select("id,title,plain_text,updated_at,visibility,user_id").eq("id", jid).maybeSingle();
      if (!j) return fail(404, "That journal entry was not found, or it is not shared with you.", "not_found");
      if (j.user_id === user.id ? !profile.settings.use_private_journals : !profile.settings.use_shared_journals) return fail(403, j.user_id === user.id ? "The assistant cannot read your private journals. Turn on \"Private journals\" in AI settings if you want it to." : "The assistant cannot read journals shared with you. Turn on \"Shared journals\" in AI settings if you want it to.", "journals_off");
      result = await runJournal({ ...common, journal: j, turns });
    } else if (mode === "doubts") {
      if (!profile.settings.use_files) return fail(403, "The assistant is not allowed to read your files, so it cannot answer from your notes. Turn on \"Use my files\" in AI settings.", "files_off");
      const moduleId = ctx?.module_id;
      let mod: Module | null = null;
      if (moduleId) {
        const { data: m } = await supabase.from("oki_modules").select("*").eq("id", moduleId).maybeSingle();
        mod = (m as Module | null) ?? null;
      }
      const fileIds = (ctx?.file_ids ?? "").split(",").filter((s) => /^[0-9a-f-]{36}$/.test(s));
      result = await runDoubts({ ...common, turns, module: mod, fileIds });
    } else {
      result = await runWithTools({ ...common, mode, turns });
    }
  } catch (e) {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    if (e instanceof UserError) return fail(400, e.message, "bad_request");
    console.error("[ai/chat] model failed:", (e as Error)?.message ?? e);
    return fail(503, AI_DOWN_MESSAGE, "ai_down");
  }

  // History off: a new chat is answered but not stored. Buttons that write need a stored message, so none are offered.
  if (!thread && !profile.settings.save_history) {
    const at = askedAt.toISOString();
    const messages: Message[] = [
      { id: crypto.randomUUID(), thread_id: "", user_id: user.id, role: "user", content: message, sources: [], created_at: at },
      { id: crypto.randomUUID(), thread_id: "", user_id: user.id, role: "assistant", content: result.text, sources: result.sources, created_at: new Date(askedAt.getTime() + 5).toISOString() },
    ];
    return json({ threadId: null, thread: null, saved: false, messages });
  }

  try {
    if (!thread) {
      const title = mode === "companion" ? `Check-in, ${new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(askedAt)}` : titleFrom(message);
      thread = await createThread(supabase, user.id, { title, mode, context: ctx });
    }
    const saved: Message[] = await saveExchange(supabase, user.id, thread.id, message, askedAt, result);
    return json({ threadId: thread.id, thread: { id: thread.id, title: thread.title, mode: thread.mode }, messages: saved, saved: true });
  } catch (e) {
    console.error("[ai/chat] save failed:", (e as Error)?.message ?? e);
    return fail(500, "The answer was ready but could not be saved. Try sending it again.", "save_failed");
  }
}
