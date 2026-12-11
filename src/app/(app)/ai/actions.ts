"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { localToISO } from "@/lib/format";
import { splitContent, withProposals, type Proposal } from "@/lib/ai/proposals";
import type { AiPrefs } from "@/lib/ai/settings";
import type { PlanStep } from "@/lib/types";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok?: false; error: string };

const settingsSchema = z.object({
  tone: z.enum(["friendly", "direct", "coach"]),
  length: z.enum(["short", "detailed"]),
  use_calendar: z.boolean(),
  use_submissions: z.boolean(),
  use_files: z.boolean(),
  use_shared_journals: z.boolean(),
  use_private_journals: z.boolean(),
  save_history: z.boolean(),
});

export async function saveAiSettings(input: AiPrefs): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { error: "Those settings were not valid. Reload the page and try again." };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "Your session ended. Sign in again, then save." };
  const { error } = await supabase.from("oki_profiles").update({ ai_settings: parsed.data }).eq("id", u.user.id);
  if (error) return { error: "Could not save your AI settings. Check your connection and try again." };
  revalidatePath("/ai", "layout");
  return { ok: true };
}

/** Delete every chat thread (messages go with them). Journal chats included. */
export async function clearChatHistory(): Promise<ActionResult<{ deleted: number }>> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "Your session ended. Sign in again, then try again." };
  const { data, error } = await supabase.from("oki_chat_threads").delete().eq("user_id", u.user.id).select("id");
  if (error) return { error: "Could not clear your chat history. Try again in a moment." };
  revalidatePath("/ai", "layout");
  return { ok: true, deleted: data?.length ?? 0 };
}

/** Delete every chat and clear the AI summary and plan on every brief of this student. */
export async function deleteAiData(): Promise<ActionResult<{ chats: number; briefs: number }>> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "Your session ended. Sign in again, then try again." };
  const { data: threads, error } = await supabase.from("oki_chat_threads").delete().eq("user_id", u.user.id).select("id");
  if (error) return { error: "Could not delete your chats. Nothing else was changed. Try again in a moment." };
  const { data: briefs, error: e2 } = await supabase.from("oki_briefs").update({ summary: null, plan: null }).eq("user_id", u.user.id).or("summary.not.is.null,plan.not.is.null").select("id");
  if (e2) return { error: "Your chats were deleted, but the summaries and plans on your briefs could not be cleared. Try again." };
  revalidatePath("/ai", "layout");
  revalidatePath("/home");
  return { ok: true, chats: threads?.length ?? 0, briefs: briefs?.length ?? 0 };
}

/**
 * The student clicked a proposed action. Only now do we write.
 * The proposal is read back from the stored message (never from the client),
 * so a forged request cannot make the server write something the assistant did not propose.
 */
export async function applyProposal(messageId: string, index: number): Promise<ActionResult<{ href?: string; message: string }>> {
  if (!z.string().uuid().safeParse(messageId).success || !Number.isInteger(index) || index < 0) return { error: "That action is not valid. Reload and try again." };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { error: "Your session ended. Sign in again, then try again." };

  const { data: msg } = await supabase.from("oki_messages").select("id, content, role").eq("id", messageId).maybeSingle();
  if (!msg || msg.role !== "assistant") return { error: "That message was not found. It may have been deleted with the chat." };
  const { text, proposals } = splitContent(msg.content as string);
  const p = proposals[index];
  if (!p) return { error: "That suggestion is no longer available." };
  if (p.applied) return { ok: true, href: p.href, message: "Already done." };

  let href: string | undefined;
  let message: string;
  if (p.kind === "create_deadline") {
    const tz = await getTz();
    const { data, error } = await supabase
      .from("oki_deadlines")
      .insert({ user_id: u.user.id, title: p.title.trim(), due_at: localToISO(p.due_date, p.time ?? "23:59", tz), module_id: p.module_id ?? null, source: "ai" })
      .select("id")
      .single();
    if (error || !data) return { error: "Could not create the deadline. Check the date and try again, or add it from the Home page." };
    href = `/briefs/${data.id}`;
    message = `Deadline "${p.title}" created.`;
    revalidatePath("/home");
    revalidatePath("/calendar");
  } else {
    const plan: PlanStep[] = p.steps.map((s) => ({ step: s.step, done: false, due: s.due ?? null }));
    const patch: { plan: PlanStep[]; summary?: string } = { plan };
    if (p.summary) patch.summary = p.summary;
    const { data, error } = await supabase.from("oki_briefs").update(patch).eq("id", p.brief_id).select("id").maybeSingle();
    if (error || !data) return { error: "Could not save the plan. The brief may have been deleted; open the deadline and check." };
    href = p.deadline_id ? `/briefs/${p.deadline_id}` : undefined;
    message = "Plan saved to the brief.";
    if (href) revalidatePath(href);
  }

  const next: Proposal[] = proposals.map((x, i) => (i === index ? { ...x, applied: true, href } : x));
  await supabase.from("oki_messages").update({ content: withProposals(text, next) }).eq("id", messageId);
  return { ok: true, href, message };
}
