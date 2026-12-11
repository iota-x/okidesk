import "server-only";
import { generateText, isStepCount, Output } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dateLabel, isoToLocal, timeLabel } from "@/lib/format";
import type { Brief, ChatMode, Deadline, Journal, Module, OkiFile } from "@/lib/types";
import { withModelFallback } from "./model";
import { systemPrompt } from "./prompt";
import { sanitizeStepDate, todayKey } from "./dates";
import { pickUsedSources, sourceHref, type RichSource } from "./sources";
import { createTools } from "./tools";
import type { AiPrefs } from "./settings";
import type { Proposal } from "./proposals";

export type Turn = { role: "user" | "assistant"; content: string };
export type RunResult = { text: string; sources: RichSource[]; proposals: Proposal[] };

type Base = { supabase: SupabaseClient; tz: string; settings: AiPrefs; userId: string; name: string; signal?: AbortSignal };

const EMPTY_ANSWER = "I looked through your data but could not finish an answer. Try asking in a shorter, more specific way.";

/** Chat, find and companion: the model may call the data tools. */
export async function runWithTools(b: Base & { mode: ChatMode; turns: Turn[] }): Promise<RunResult> {
  const now = new Date();
  return withModelFallback(async (m) => {
    // Fresh tools per model attempt so a failed attempt leaves no stray sources.
    const env = await createTools({ supabase: b.supabase, tz: b.tz, now, settings: b.settings, userId: b.userId });
    const r = await generateText({ maxRetries: 0,
      model: m,
      system: systemPrompt({ name: b.name, tz: b.tz, now, settings: b.settings, mode: b.mode, toolNames: Object.keys(env.tools) }),
      messages: b.turns,
      tools: env.tools,
      stopWhen: isStepCount(6),
      temperature: 0.3,
      abortSignal: b.signal,
    });
    const text = r.text.trim() || EMPTY_ANSWER;
    return { text, sources: pickUsedSources(env.candidates, text, b.mode === "find" ? 12 : 6), proposals: env.proposals };
  });
}

/* ---------------- journal side panel ---------------- */
export async function runJournal(b: Base & { journal: Pick<Journal, "id" | "title" | "plain_text" | "updated_at">; turns: Turn[] }): Promise<RunResult> {
  const now = new Date();
  const system = [
    systemPrompt({ name: b.name, tz: b.tz, now, settings: b.settings, mode: "journal", toolNames: [] }),
    "",
    `The student is reading one journal entry and asking about it. Answer only from the entry below. If the entry does not say it, say so. Do not call tools.`,
    `ENTRY TITLE: ${b.journal.title}`,
    `ENTRY LAST EDITED: ${dateLabel(b.journal.updated_at, b.tz)}`,
    `ENTRY TEXT:\n${b.journal.plain_text.slice(0, 20000) || "(the entry is empty)"}`,
  ].join("\n");
  const text = await withModelFallback(async (m) => (await generateText({ maxRetries: 0, model: m, system, messages: b.turns, temperature: 0.3, abortSignal: b.signal })).text.trim());
  return { text: text || EMPTY_ANSWER, sources: [{ type: "journal", id: b.journal.id, title: b.journal.title, href: sourceHref("journal", b.journal.id), meta: "Journal" }], proposals: [] };
}

/* ---------------- doubts: answer from the student's notes, cite them ---------------- */
const doubtSchema = z.object({
  coverage: z.enum(["notes", "partly", "none"]).describe("Do the provided notes answer the question? notes = fully, partly = some of it, none = not at all"),
  answer: z.string().describe("The answer. If coverage is partly or none, put only the part from the notes here when there is one, and everything else in general_answer."),
  general_answer: z.string().describe("General-knowledge answer for whatever the notes do not cover. Empty string when the notes cover it fully."),
  used_file_ids: z.array(z.string()).describe("ids of the notes/files whose content you actually used"),
});

export async function runDoubts(b: Base & { turns: Turn[]; module: Module | null; fileIds: string[] }): Promise<RunResult> {
  const now = new Date();
  let q = b.supabase.from("oki_files").select("*").not("text_content", "is", null).order("created_at", { ascending: false }).limit(30);
  if (b.fileIds.length) q = q.in("id", b.fileIds);
  else if (b.module) q = q.eq("module_id", b.module.id);
  const { data } = await q;
  const files = ((data ?? []) as OkiFile[]).filter((f) => f.text_content?.trim());
  const corpus = files.map((f) => `### FILE id=${f.id} name="${f.name}"\n${(f.text_content ?? "").slice(0, 8000)}`).join("\n\n").slice(0, 40000);
  const system = [
    systemPrompt({ name: b.name, tz: b.tz, now, settings: b.settings, mode: "doubts", toolNames: ["search_files"] }),
    "",
    `Module: ${b.module?.name ?? "not chosen"}.`,
    "Answer the student's question using ONLY the notes below first. Set coverage honestly: 'notes' if the notes answer it, 'partly' if they answer only some of it, 'none' if they do not. Never pretend the notes say something they do not. For anything the notes do not cover, write it in general_answer from general knowledge. List in used_file_ids only files you actually used.",
    corpus ? `NOTES:\n${corpus}` : "NOTES: (the student has no saved notes with text for this selection)",
  ].join("\n");
  const out = await withModelFallback(async (m) => {
    const r = await generateText({ maxRetries: 0, model: m, system, messages: b.turns, output: Output.object({ schema: doubtSchema }), temperature: 0.3, abortSignal: b.signal });
    return r.output;
  });
  const used = files.filter((f) => out.used_file_ids.includes(f.id));
  const sources: RichSource[] = used.map((f) => ({ type: "file", id: f.id, title: f.name, href: sourceHref("file", f.id), meta: f.kind === "note" ? "Note" : "File" }));
  const parts: string[] = [];
  const cover = used.length && out.coverage !== "none";
  if (cover && out.answer.trim()) parts.push(out.answer.trim());
  if (!cover || out.coverage !== "notes") {
    const general = (out.general_answer || (!cover ? out.answer : "")).trim();
    if (general) {
      parts.push(out.coverage === "none" || !cover ? "Your notes don't cover this." : "Your notes only cover part of this.");
      parts.push(`**Not from your notes:** ${general}`);
    }
  }
  return { text: parts.join("\n\n") || EMPTY_ANSWER, sources: cover ? sources : [], proposals: [] };
}

/* ---------------- summarize: short summary + dated plan ---------------- */
const planSchema = z.object({
  summary: z.string().describe("A summary in at most 5 short sentences or bullets"),
  steps: z
    .array(z.object({ step: z.string().describe("one concrete action, starts with a verb"), due_date: z.string().nullable().describe("YYYY-MM-DD between today and the deadline, or null") }))
    .min(3)
    .max(8),
});

export type SummarizeInput =
  | { kind: "brief"; briefId: string }
  | { kind: "file"; fileId: string }
  | { kind: "text"; text: string };

export async function runSummarize(b: Base & { input: SummarizeInput }): Promise<RunResult & { title: string }> {
  const now = new Date();
  const today = todayKey(now, b.tz);
  let title = "Pasted text";
  let body = "";
  let source: RichSource | null = null;
  let deadline: Deadline | null = null;
  let briefId: string | null = null;
  if (b.input.kind === "brief") {
    const { data: brief } = await b.supabase.from("oki_briefs").select("*").eq("id", b.input.briefId).maybeSingle();
    if (!brief) throw new UserError("That brief was not found. Pick a brief from the list.");
    const br = brief as Brief;
    if (br.deadline_id) {
      const { data: dl } = await b.supabase.from("oki_deadlines").select("*").eq("id", br.deadline_id).maybeSingle();
      deadline = (dl as Deadline | null) ?? null;
    }
    briefId = br.id;
    title = br.title;
    body = br.body;
    source = { type: "brief", id: br.id, title: br.title, href: sourceHref("brief", br.id, { deadlineId: br.deadline_id }), meta: "Brief" };
  } else if (b.input.kind === "file") {
    const { data: f } = await b.supabase.from("oki_files").select("*").eq("id", b.input.fileId).maybeSingle();
    if (!f) throw new UserError("That file was not found. Pick a file from the list.");
    const file = f as OkiFile;
    if (!file.text_content?.trim()) throw new UserError("Okidesk has no text for this file yet, so it cannot be summarised. Paste the text instead, or open the file and add notes.");
    title = file.name;
    body = file.text_content;
    source = { type: "file", id: file.id, title: file.name, href: sourceHref("file", file.id), meta: "File" };
    if (file.deadline_id) {
      const { data: dl } = await b.supabase.from("oki_deadlines").select("*").eq("id", file.deadline_id).maybeSingle();
      deadline = (dl as Deadline | null) ?? null;
      const { data: fb } = await b.supabase.from("oki_briefs").select("id").eq("deadline_id", file.deadline_id).maybeSingle();
      briefId = (fb?.id as string | undefined) ?? null;
    }
  } else {
    body = b.input.text;
  }
  const deadlineDay = deadline ? isoToLocal(deadline.due_at, b.tz).date : null;
  const system = [
    systemPrompt({ name: b.name, tz: b.tz, now, settings: b.settings, mode: "summarize", toolNames: ["search_files"] }),
    "",
    "Summarise the text below for the student and write a step-by-step plan to get the work done.",
    deadline ? `The deadline is "${deadline.title}", due ${dateLabel(deadline.due_at, b.tz)} ${timeLabel(deadline.due_at, b.tz)} (${deadlineDay}). Today is ${today}. Give each step a due_date on or before ${deadlineDay} and not before ${today}, spread sensibly, with the last steps leaving time to review.` : `There is no deadline. Set every due_date to null.`,
    "Use only what the text says. Do not invent requirements, word counts, sources or dates that are not in it.",
    `TEXT:\n${body.slice(0, 30000)}`,
  ].join("\n");
  const out = await withModelFallback(async (m) => (await generateText({ maxRetries: 0, model: m, system, prompt: "Summarise and plan.", output: Output.object({ schema: planSchema }), temperature: 0.3, abortSignal: b.signal })).output);
  const steps = out.steps.map((s) => ({ step: s.step.trim(), due: sanitizeStepDate(s.due_date, today, deadlineDay) }));
  const lines = [out.summary.trim(), "", "**Step-by-step plan**", ...steps.map((s, i) => `${i + 1}. ${s.step}${s.due ? ` (by ${dayWords(s.due)})` : ""}`)];
  const proposals: Proposal[] = briefId ? [{ kind: "save_plan", label: "Save plan to brief", brief_id: briefId, deadline_id: deadline?.id ?? null, summary: out.summary.trim(), steps }] : [];
  return { title, text: lines.join("\n"), sources: source ? [source] : [], proposals };
}

function dayWords(key: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(key + "T00:00:00Z"));
}

/** An error whose message is safe and useful to show to the student. */
export class UserError extends Error {}
