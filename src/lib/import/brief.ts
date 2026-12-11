import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Make a resource the brief for its deadline: creates the brief or updates the one that exists
 * (oki_briefs.file_id + body from the file's text). Without a linked deadline the brief stands alone.
 */
export async function markFileAsBrief(supabase: SupabaseClient, userId: string, fileId: string): Promise<{ error: string } | { ok: true; briefId: string; deadlineId: string | null }> {
  const { data: file } = await supabase.from("oki_files").select("id,name,module_id,deadline_id,text_content").eq("id", fileId).maybeSingle();
  if (!file) return { error: "We can't find that resource any more. Refresh the page." };
  const text = (file.text_content as string | null)?.trim() ?? "";
  const title = String(file.name).replace(/\.[a-z0-9]{1,5}$/i, "").slice(0, 200) || "Brief";

  const q = supabase.from("oki_briefs").select("id,module_id").limit(1);
  const { data: existing } = file.deadline_id ? await q.eq("deadline_id", file.deadline_id).maybeSingle() : await q.eq("file_id", file.id).maybeSingle();

  if (existing) {
    const patch: Record<string, unknown> = { file_id: file.id, module_id: existing.module_id ?? file.module_id };
    if (text) patch.body = text;
    const { error } = await supabase.from("oki_briefs").update(patch).eq("id", existing.id);
    if (error) return { error: "We couldn't update the brief. Try again." };
    return { ok: true, briefId: existing.id, deadlineId: file.deadline_id };
  }
  const { data: created, error } = await supabase
    .from("oki_briefs")
    .insert({ user_id: userId, deadline_id: file.deadline_id, module_id: file.module_id, title, body: text, file_id: file.id })
    .select("id")
    .single();
  if (error || !created) return { error: "We couldn't create the brief. Try again." };
  return { ok: true, briefId: created.id, deadlineId: file.deadline_id };
}
