"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { blocksToPlainText, newBlock, normalizeEmail, sanitizeBlocks, MOODS } from "@/lib/journals";
import type { JournalBlock, JournalComment, JournalShare } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_SIGNED_IN = "You're signed out. Sign in again, then retry.";
const SAVE_FAIL = "Couldn't reach the server. Check your connection and try again.";

async function ctx() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

async function profileName(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, fallback: string) {
  const { data } = await supabase.from("oki_profiles").select("name").eq("id", userId).maybeSingle();
  return (data?.name as string | undefined)?.trim() || fallback;
}

/** Create an untitled journal and return its id (caller redirects). */
export async function createJournal(input: { module?: string | null; deadline?: string | null }): Promise<{ error: string } | { id: string }> {
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const module_id = input.module && UUID.test(input.module) ? input.module : null;
  const deadline_id = input.deadline && UUID.test(input.deadline) ? input.deadline : null;
  const owner_name = await profileName(supabase, user.id, user.email?.split("@")[0] ?? "");
  const { data, error } = await supabase
    .from("oki_journals")
    .insert({ user_id: user.id, module_id, deadline_id, title: "Untitled entry", content: [newBlock("text")], plain_text: "", owner_name })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't create the entry. Try again in a moment." };
  revalidatePath("/journals");
  return { id: data.id as string };
}

/** Same as createJournal but redirects to the editor on success. */
export async function createJournalAndOpen(input: { module?: string | null; deadline?: string | null }): Promise<{ error: string }> {
  const res = await createJournal(input);
  if ("error" in res) return res;
  redirect(`/journals/${res.id}`);
}

export type SaveInput = {
  title: string;
  content: JournalBlock[];
  /** Owner-only fields. Ignored for editors. */
  module_id?: string | null;
  deadline_id?: string | null;
  mood?: string | null;
};

/** Autosave. Writes content and plain_text together. */
export async function saveJournal(id: string, input: SaveInput): Promise<{ error: string } | { updatedAt: string }> {
  if (!UUID.test(id)) return { error: "This entry link is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const content = sanitizeBlocks(input.content);
  const patch: Record<string, unknown> = {
    title: (input.title ?? "").trim().slice(0, 200) || "Untitled entry",
    content,
    plain_text: blocksToPlainText(content),
  };
  const { data: j } = await supabase.from("oki_journals").select("user_id").eq("id", id).maybeSingle();
  if (!j) return { error: "This entry is no longer available to you." };
  if (j.user_id === user.id) {
    if ("module_id" in input) patch.module_id = input.module_id && UUID.test(input.module_id) ? input.module_id : null;
    if ("deadline_id" in input) patch.deadline_id = input.deadline_id && UUID.test(input.deadline_id) ? input.deadline_id : null;
    if ("mood" in input) patch.mood = input.mood && (MOODS as readonly string[]).includes(input.mood) ? input.mood : null;
  }
  const { data, error } = await supabase.from("oki_journals").update(patch).eq("id", id).select("updated_at");
  if (error) return { error: SAVE_FAIL };
  if (!data?.length) return { error: "You can view this entry but not edit it. Ask the owner for edit access." };
  revalidatePath("/journals");
  return { updatedAt: data[0].updated_at as string };
}

export async function deleteJournal(id: string): Promise<{ error: string } | { ok: true }> {
  if (!UUID.test(id)) return { error: "This entry link is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const { data, error } = await supabase.from("oki_journals").delete().eq("id", id).eq("user_id", user.id).select("id");
  if (error || !data?.length) return { error: "Couldn't delete the entry. Only the owner can delete it." };
  revalidatePath("/journals");
  return { ok: true };
}

export async function setVisibility(id: string, shared: boolean): Promise<{ error: string } | { ok: true }> {
  if (!UUID.test(id)) return { error: "This entry link is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const { data, error } = await supabase
    .from("oki_journals")
    .update({ visibility: shared ? "shared" : "private" })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { error: "Couldn't change sharing. Only the owner can do this." };
  revalidatePath("/journals");
  revalidatePath(`/journals/${id}`);
  revalidatePath(`/journals/${id}/share`);
  return { ok: true };
}

export async function addShare(id: string, email: string, role: "viewer" | "editor"): Promise<{ error: string } | { share: JournalShare }> {
  if (!UUID.test(id)) return { error: "This entry link is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const clean = normalizeEmail(email);
  if (!clean) return { error: "Enter a full email address, like name@gmail.com." };
  if (clean === user.email?.toLowerCase()) return { error: "That's your own email. Invite a classmate instead." };
  if (role !== "viewer" && role !== "editor") role = "viewer";
  const { data, error } = await supabase
    .from("oki_journal_shares")
    .insert({ journal_id: id, owner_id: user.id, email: clean, role })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") return { error: `${clean} already has access. Change their role in the list instead.` };
    return { error: "Couldn't send the invite. Only the owner can share this entry." };
  }
  revalidatePath(`/journals/${id}/share`);
  return { share: data as JournalShare };
}

export async function updateShareRole(journalId: string, shareId: string, role: "viewer" | "editor"): Promise<{ error: string } | { ok: true }> {
  if (!UUID.test(journalId) || !UUID.test(shareId)) return { error: "This invite is not valid." };
  if (role !== "viewer" && role !== "editor") return { error: "Pick Can view or Can edit." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const { data, error } = await supabase.from("oki_journal_shares").update({ role }).eq("id", shareId).eq("journal_id", journalId).eq("owner_id", user.id).select("id");
  if (error || !data?.length) return { error: "Couldn't change their access. Reload and try again." };
  revalidatePath(`/journals/${journalId}/share`);
  return { ok: true };
}

export async function removeShare(journalId: string, shareId: string): Promise<{ error: string } | { ok: true }> {
  if (!UUID.test(journalId) || !UUID.test(shareId)) return { error: "This invite is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const { data, error } = await supabase.from("oki_journal_shares").delete().eq("id", shareId).eq("journal_id", journalId).eq("owner_id", user.id).select("id");
  if (error || !data?.length) return { error: "Couldn't remove them. Reload and try again." };
  revalidatePath(`/journals/${journalId}/share`);
  return { ok: true };
}

export async function addComment(journalId: string, body: string): Promise<{ error: string } | { comment: JournalComment }> {
  if (!UUID.test(journalId)) return { error: "This entry link is not valid." };
  const text = (body ?? "").trim();
  if (!text) return { error: "Write something before posting." };
  if (text.length > 2000) return { error: "Keep comments under 2,000 characters." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const author_name = await profileName(supabase, user.id, user.email?.split("@")[0] ?? "Someone");
  const { data, error } = await supabase
    .from("oki_journal_comments")
    .insert({ journal_id: journalId, user_id: user.id, author_name, body: text })
    .select("*")
    .single();
  if (error || !data) return { error: "Couldn't post your comment. Check you still have access to this entry." };
  return { comment: data as JournalComment };
}

export async function deleteComment(journalId: string, commentId: string): Promise<{ error: string } | { ok: true }> {
  if (!UUID.test(journalId) || !UUID.test(commentId)) return { error: "This comment is not valid." };
  const { supabase, user } = await ctx();
  if (!user) return { error: NOT_SIGNED_IN };
  const { data, error } = await supabase.from("oki_journal_comments").delete().eq("id", commentId).eq("user_id", user.id).select("id");
  if (error || !data?.length) return { error: "Couldn't delete the comment." };
  return { ok: true };
}
