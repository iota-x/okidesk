"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/storage";
import { markFileAsBrief } from "@/lib/import/brief";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Res = { error: string } | { ok: true; count: number };

/** Finish saving items that arrived through the share sheet: tag a course, optionally mark as brief. */
export async function saveSharedItems(input: { ids: string[]; moduleId: string | null; asBrief: boolean }): Promise<Res> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const ids = input.ids.filter((i) => UUID.test(i)).slice(0, 20);
  if (!ids.length) return { error: "There is nothing to save. Share the file again." };
  const moduleId = input.moduleId && UUID.test(input.moduleId) ? input.moduleId : null;
  const { data, error } = await supabase.from("oki_files").update({ module_id: moduleId, is_draft: false }).in("id", ids).select("id");
  if (error || !data?.length) return { error: "We couldn't save that. It may already have been saved or cancelled." };
  if (input.asBrief && ids.length === 1) {
    const r = await markFileAsBrief(supabase, auth.user.id, ids[0]);
    if ("error" in r) return r;
  }
  revalidatePath("/resources");
  return { ok: true, count: data.length };
}

/** Cancel: delete the pending items and their uploaded files. Only drafts can be cancelled this way. */
export async function cancelSharedItems(ids: string[]): Promise<Res> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const clean = ids.filter((i) => UUID.test(i)).slice(0, 20);
  if (!clean.length) return { ok: true, count: 0 };
  const { data } = await supabase.from("oki_files").delete().in("id", clean).eq("is_draft", true).select("storage_path");
  const paths = (data ?? []).map((r) => r.storage_path).filter(Boolean) as string[];
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  revalidatePath("/resources");
  return { ok: true, count: data?.length ?? 0 };
}

/** A link or text shared before the student was signed in arrives as page parameters; save it now. */
export async function saveSharedDraft(input: { kind: "link" | "note"; name: string; url?: string; text?: string; moduleId: string | null; asBrief: boolean }): Promise<Res> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "You are signed out. Sign in again and retry." };
  const moduleId = input.moduleId && UUID.test(input.moduleId) ? input.moduleId : null;
  const name = input.name.trim().slice(0, 200) || (input.kind === "link" ? "Shared link" : "Shared note");
  const row =
    input.kind === "link"
      ? { kind: "link", name, url: input.url?.slice(0, 2000) }
      : { kind: "note", name, text_content: (input.text ?? "").slice(0, 100_000) };
  const { data, error } = await supabase.from("oki_files").insert({ user_id: auth.user.id, module_id: moduleId, tags: ["shared"], ...row }).select("id").single();
  if (error || !data) return { error: "We couldn't save that. Check your connection and try again." };
  if (input.asBrief) {
    const r = await markFileAsBrief(supabase, auth.user.id, data.id);
    if ("error" in r) return r;
  }
  revalidatePath("/resources");
  return { ok: true, count: 1 };
}
