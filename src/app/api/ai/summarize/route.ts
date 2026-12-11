import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { aiConfigured, AI_DOWN_MESSAGE } from "@/lib/ai/model";
import { authed, createThread, loadProfile, overLimit, saveExchange, titleFrom } from "@/lib/ai/persist";
import { RATE_LIMIT_MESSAGE } from "@/lib/ai/rate-limit";
import { runSummarize, UserError, type SummarizeInput } from "@/lib/ai/run";
import { DEFAULT_TZ } from "@/lib/format";

export const maxDuration = 60;

const body = z.object({
  brief: z.string().uuid().optional(),
  file: z.string().uuid().optional(),
  text: z.string().trim().min(20, "Paste at least a few sentences to summarise.").max(30000, "That text is too long. Paste up to 30,000 characters.").optional(),
});

const fail = (status: number, error: string, code: string) => NextResponse.json({ error, code }, { status });

// The proxy treats /api/* as public, so this handler checks the user itself.
export async function POST(req: NextRequest) {
  const a = await authed();
  if (!a) return fail(401, "Your session ended. Sign in again to use the assistant.", "signed_out");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "That request was not valid.", "bad_request");
  const { brief, file, text } = parsed.data;
  const input: SummarizeInput | null = brief ? { kind: "brief", briefId: brief } : file ? { kind: "file", fileId: file } : text ? { kind: "text", text } : null;
  if (!input) return fail(400, "Pick a brief or a file, or paste some text to summarise.", "bad_request");
  if (!aiConfigured()) return fail(503, "The assistant is not set up on this server (no Gemini API key). Ask the person who runs Okidesk to add GEMINI_API_KEY.", "not_configured");

  const { supabase, user } = a;
  if (await overLimit(supabase)) return fail(429, RATE_LIMIT_MESSAGE, "rate_limited");
  const profile = await loadProfile(supabase, user.id);
  if (input.kind === "file" && !profile.settings.use_files) return fail(403, "The assistant is not allowed to read your files. Turn on \"Use my files\" in AI settings, or paste the text instead.", "files_off");

  let tz = DEFAULT_TZ;
  try {
    const c = decodeURIComponent(req.cookies.get("tz")?.value ?? "");
    if (c) {
      new Intl.DateTimeFormat("en", { timeZone: c });
      tz = c;
    }
  } catch {
    /* keep default */
  }

  const askedAt = new Date();
  try {
    const result = await runSummarize({ supabase, tz, settings: profile.settings, name: profile.name, signal: req.signal, input });
    const title = `Summary: ${titleFrom(result.title, 40)}`;
    const thread = await createThread(supabase, user.id, { title, mode: "summarize", context: brief ? { brief_id: brief } : file ? { file_id: file } : null });
    const messages = await saveExchange(supabase, user.id, thread.id, `Summarise: ${result.title}`, askedAt, result);
    return NextResponse.json({ threadId: thread.id, thread: { id: thread.id, title: thread.title, mode: thread.mode }, messages });
  } catch (e) {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    if (e instanceof UserError) return fail(400, e.message, "bad_request");
    console.error("[ai/summarize] failed:", (e as Error)?.message ?? e);
    return fail(503, AI_DOWN_MESSAGE, "ai_down");
  }
}
