import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { BUCKET, safeName, MAX_UPLOAD_BYTES } from "@/lib/storage";
import { extractFileText } from "@/lib/import/extract";

// Web Share Target (see src/app/manifest.ts). The phone's share sheet POSTs here. The proxy does not
// guard /api/*, so this route checks the session itself.

const URL_RE = /https?:\/\/[^\s<>"']+/i;
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

function to(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export async function GET(request: Request) {
  return to(request, "/resources/save");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return to(request, "/resources/save?error=unreadable");
  }
  const title = str(form.get("title"));
  const text = str(form.get("text"));
  const sharedUrl = str(form.get("url")) || (text.match(URL_RE)?.[0] ?? "");
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);

  if (!user) {
    // Signed out: keep the link or text through sign-in. A shared file can't be carried through, so say so.
    const p = new URLSearchParams();
    if (title) p.set("title", title.slice(0, 200));
    if (text) p.set("text", text.slice(0, 1500));
    if (sharedUrl) p.set("url", sharedUrl.slice(0, 1500));
    if (files.length) p.set("lost", "file");
    return to(request, `/login?next=${encodeURIComponent(`/resources/save${p.size ? `?${p}` : ""}`)}`);
  }

  const ids: string[] = [];
  let tooBig = false;

  for (const file of files.slice(0, 10)) {
    if (file.size > MAX_UPLOAD_BYTES) {
      tooBig = true;
      continue;
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const path = `${user.id}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, buf, { contentType: file.type || undefined });
    if (upErr) continue;
    const { text: extracted } = await extractFileText(buf, file.name, file.type);
    const { data } = await supabase
      .from("oki_files")
      .insert({ user_id: user.id, kind: "file", name: file.name.slice(0, 200), storage_path: path, mime: file.type || null, size: file.size, text_content: extracted || null, is_draft: true, tags: ["shared"] })
      .select("id")
      .single();
    if (data) ids.push(data.id);
    else await supabase.storage.from(BUCKET).remove([path]);
  }

  if (!files.length) {
    if (sharedUrl) {
      let name = title;
      if (!name) {
        try {
          name = new URL(sharedUrl).hostname.replace(/^www\./, "");
        } catch {
          name = "Shared link";
        }
      }
      const { data } = await supabase.from("oki_files").insert({ user_id: user.id, kind: "link", name: name.slice(0, 200), url: sharedUrl.slice(0, 2000), is_draft: true, tags: ["shared"] }).select("id").single();
      if (data) ids.push(data.id);
    } else if (text || title) {
      const body = [text].filter(Boolean).join("\n");
      const { data } = await supabase
        .from("oki_files")
        .insert({ user_id: user.id, kind: "note", name: (title || body.split("\n")[0]).slice(0, 80) || "Shared note", text_content: body.slice(0, 100_000) || null, is_draft: true, tags: ["shared"] })
        .select("id")
        .single();
      if (data) ids.push(data.id);
    }
  }

  const q = new URLSearchParams();
  for (const i of ids) q.append("id", i);
  if (tooBig) q.set("error", "too_large");
  else if (!ids.length) q.set("error", "unreadable");
  return to(request, `/resources/save${q.size ? `?${q}` : ""}`);
}
