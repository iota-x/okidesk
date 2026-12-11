"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET, signedUrl } from "@/lib/storage";
import { MAX_UPLOAD_BYTES } from "@/lib/import/safe-name";
import { extractFileText } from "@/lib/import/extract";
import { markFileAsBrief } from "@/lib/import/brief";

type Err = { error: string };
export type ActionOk<T = object> = Err | ({ ok: true } & T);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNED_OUT: Err = { error: "You are signed out. Sign in again and retry." };
const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);

async function whoami() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

function refresh(moduleId?: string | null, deadlineId?: string | null) {
  revalidatePath("/resources");
  revalidatePath("/home");
  if (moduleId) revalidatePath(`/courses/${moduleId}`);
  if (deadlineId) revalidatePath(`/briefs/${deadlineId}`);
}

/** The browser has already uploaded the bytes to storage; this records the row and extracts text for search and AI. */
export async function createFileResource(input: { path: string; name: string; mime: string; size: number; module_id?: string | null; deadline_id?: string | null }): Promise<ActionOk<{ id: string; textChars: number }>> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  const name = String(input.name ?? "").trim().slice(0, 200);
  if (!name) return { error: "The file has no name. Rename it and upload again." };
  if (!input.path?.startsWith(`${user.id}/`) || input.path.includes("..")) return { error: "That upload isn't in your folder. Try uploading again." };
  if (input.size > MAX_UPLOAD_BYTES) return { error: `${name} is over 25 MB. Compress it or upload a smaller file.` };

  let text = "";
  const { data: blob } = await supabase.storage.from(BUCKET).download(input.path);
  if (!blob) return { error: "The upload didn't reach storage. Check your connection and upload again." };
  if (blob.size <= MAX_UPLOAD_BYTES) text = (await extractFileText(Buffer.from(await blob.arrayBuffer()), name, input.mime || blob.type || "")).text;

  const moduleId = id(input.module_id);
  const deadlineId = id(input.deadline_id);
  const { data, error } = await supabase
    .from("oki_files")
    .insert({ user_id: user.id, kind: "file", name, storage_path: input.path, mime: input.mime || blob.type || null, size: blob.size, text_content: text || null, module_id: moduleId, deadline_id: deadlineId })
    .select("id")
    .single();
  if (error || !data) {
    await supabase.storage.from(BUCKET).remove([input.path]);
    return { error: "We couldn't save that file. Check your connection and try again." };
  }
  refresh(moduleId, deadlineId);
  return { ok: true, id: data.id, textChars: text.length };
}

export async function createLinkResource(input: { url: string; name?: string; module_id?: string | null; deadline_id?: string | null }): Promise<ActionOk<{ id: string }>> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  let raw = String(input.url ?? "").trim();
  if (raw && !/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { error: "That doesn't look like a link. Paste the full address, for example https://drive.google.com/…" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { error: "Only http and https links can be saved. Paste the web address." };
  const name = (input.name?.trim() || u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname.replace(/\/$/, "") : "")).slice(0, 200);
  const moduleId = id(input.module_id);
  const deadlineId = id(input.deadline_id);
  const { data, error } = await supabase.from("oki_files").insert({ user_id: user.id, kind: "link", name, url: u.toString(), module_id: moduleId, deadline_id: deadlineId }).select("id").single();
  if (error || !data) return { error: "We couldn't save that link. Check your connection and try again." };
  refresh(moduleId, deadlineId);
  return { ok: true, id: data.id };
}

export async function createNoteResource(input: { name: string; body: string; module_id?: string | null; deadline_id?: string | null }): Promise<ActionOk<{ id: string }>> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  const body = String(input.body ?? "").trim();
  const name = (String(input.name ?? "").trim() || body.split("\n")[0].slice(0, 60)).slice(0, 200);
  if (!body) return { error: "Write something in the note first." };
  if (!name) return { error: "Give the note a title." };
  const moduleId = id(input.module_id);
  const deadlineId = id(input.deadline_id);
  const { data, error } = await supabase.from("oki_files").insert({ user_id: user.id, kind: "note", name, text_content: body.slice(0, 100_000), module_id: moduleId, deadline_id: deadlineId }).select("id").single();
  if (error || !data) return { error: "We couldn't save that note. Check your connection and try again." };
  refresh(moduleId, deadlineId);
  return { ok: true, id: data.id };
}

export async function updateResource(fileId: string, patch: { name: string; module_id: string | null; deadline_id: string | null }): Promise<ActionOk> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  if (!id(fileId)) return { error: "We can't find that resource. Refresh the page." };
  const name = String(patch.name ?? "").trim().slice(0, 200);
  if (!name) return { error: "The name can't be empty. Type a name or leave it as it was." };
  const moduleId = id(patch.module_id);
  const deadlineId = id(patch.deadline_id);
  const { error } = await supabase.from("oki_files").update({ name, module_id: moduleId, deadline_id: deadlineId }).eq("id", fileId);
  if (error) return { error: "We couldn't save the changes. Try again." };
  refresh(moduleId, deadlineId);
  return { ok: true };
}

export async function markAsBrief(fileId: string): Promise<ActionOk<{ briefId: string; deadlineId: string | null }>> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  if (!id(fileId)) return { error: "We can't find that resource. Refresh the page." };
  const r = await markFileAsBrief(supabase, user.id, fileId);
  if ("error" in r) return r;
  refresh(null, r.deadlineId);
  revalidatePath("/submit");
  return r;
}

export async function deleteResource(fileId: string): Promise<ActionOk> {
  const { supabase, user } = await whoami();
  if (!user) return SIGNED_OUT;
  if (!id(fileId)) return { error: "We can't find that resource. Refresh the page." };
  const { data: f } = await supabase.from("oki_files").select("storage_path,module_id,deadline_id").eq("id", fileId).maybeSingle();
  if (!f) return { ok: true };
  const { error } = await supabase.from("oki_files").delete().eq("id", fileId);
  if (error) return { error: "We couldn't delete that. Try again." };
  if (f.storage_path) await supabase.storage.from(BUCKET).remove([f.storage_path]);
  refresh(f.module_id, f.deadline_id);
  return { ok: true };
}

/** Short-lived link for the preview. Null when the resource has no stored file. */
export async function resourcePreview(fileId: string): Promise<{ url: string | null }> {
  const { supabase, user } = await whoami();
  if (!user || !id(fileId)) return { url: null };
  const { data: f } = await supabase.from("oki_files").select("storage_path").eq("id", fileId).maybeSingle();
  if (!f?.storage_path) return { url: null };
  return { url: await signedUrl(f.storage_path, 3600) };
}
