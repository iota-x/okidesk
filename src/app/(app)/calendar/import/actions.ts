"use server";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { isoToLocal } from "@/lib/format";
import { detectDates, type DetectContext, type ImportItem } from "@/lib/import/detect";
import { extractFileText, extractImageText, isImage } from "@/lib/import/extract";
import { fetchIcsText, IcsFetchError } from "@/lib/import/fetch-ics";
import { parseIcs } from "@/lib/import/ics";
import { icsToItems } from "@/lib/import/ics-items";

export type ImportResult = { error: string } | { id: string; count: number; via?: "busy" | "off" };

const MAX_FILE = 4 * 1024 * 1024; // hosting limit for a request body is about 4.5 MB
const NO_DATES = "We couldn't find any dates in that. Check that it includes dates like 18 Dec or 14/12/2026, or add the events by hand.";

async function setup() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const tz = await getTz();
  const { data: mods } = await supabase.from("oki_modules").select("name,code").eq("archived", false);
  const ctx: DetectContext = { today: isoToLocal(new Date().toISOString(), tz).date, tz, modules: mods ?? [] };
  return { supabase, user: data.user, tz, ctx };
}

async function store(
  s: NonNullable<Awaited<ReturnType<typeof setup>>>,
  row: { source_name: string; source_kind: "text" | "file" | "ics" | "link"; raw_text: string | null; items: ImportItem[]; note?: string },
): Promise<ImportResult> {
  const via = row.note ? (/busy/.test(row.note) ? ("busy" as const) : ("off" as const)) : undefined;
  if (!row.items.length) return { error: NO_DATES };
  const { data, error } = await s.supabase
    .from("oki_imports")
    .insert({ user_id: s.user.id, source_name: row.source_name.slice(0, 120), source_kind: row.source_kind, raw_text: row.raw_text?.slice(0, 100_000) ?? null, detected: row.items })
    .select("id")
    .single();
  if (error || !data) return { error: "We found dates but couldn't save them for review. Check your connection and try again." };
  return { id: data.id, count: row.items.length, via };
}

export async function importFromText(fd: FormData): Promise<ImportResult> {
  const s = await setup();
  if (!s) return { error: "You are signed out. Sign in again and retry." };
  const text = String(fd.get("text") ?? "").trim();
  if (text.length < 8) return { error: "Paste some text first, for example the dates section of your syllabus or an email from your tutor." };
  const { items, note } = await detectDates(text, s.ctx);
  return store(s, { source_name: "Pasted text", source_kind: "text", raw_text: text, items, note });
}

export async function importFromFile(fd: FormData): Promise<ImportResult> {
  const s = await setup();
  if (!s) return { error: "You are signed out. Sign in again and retry." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file first: a PDF, Word document, photo, .ics or .txt file." };
  if (file.size > MAX_FILE) return { error: `${file.name} is ${(file.size / 1048576).toFixed(1)} MB. Files up to 4 MB work here. Copy the dates section and paste it as text instead.` };
  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name;
  const mime = file.type || "";

  if (/\.ics$/i.test(name) || mime === "text/calendar") {
    const events = parseIcs(buf.toString("utf8"), { tz: s.tz });
    const items = icsToItems(events, s.ctx);
    if (!events.length) return { error: "That file has no events in it. Export the calendar again and retry." };
    if (!items.length) return { error: "Every event in that file is more than a month in the past, so nothing was added." };
    return store(s, { source_name: name, source_kind: "ics", raw_text: null, items });
  }

  let text = "";
  if (isImage(name, mime)) {
    if (!process.env.GEMINI_API_KEY) return { error: "Reading photos needs the AI service, which isn't set up. Upload a PDF or paste the text instead." };
    try {
      text = await extractImageText(buf, mime);
    } catch {
      return { error: "We couldn't read that photo just now (the AI service is busy). Try again in a minute, or paste the text instead." };
    }
    if (!text) return { error: "We couldn't find any text in that photo. Use a sharper, straight-on picture, or paste the text." };
  } else {
    const r = await extractFileText(buf, name, mime);
    text = r.text;
    if (r.how === "none") return { error: `We can't read ${name}. Upload a PDF, Word (.docx), .txt or .ics file, a photo, or paste the text.` };
    if (!text) return { error: "That file has no selectable text (it may be a scan). Upload a photo of the page or paste the text instead." };
  }
  const { items, note } = await detectDates(text, s.ctx);
  return store(s, { source_name: name, source_kind: "file", raw_text: text, items, note });
}

export async function importFromUrl(fd: FormData): Promise<ImportResult> {
  const s = await setup();
  if (!s) return { error: "You are signed out. Sign in again and retry." };
  const url = String(fd.get("url") ?? "").trim();
  if (!url) return { error: "Paste a calendar link first. It should start with https:// or webcal://." };
  let host = url;
  try {
    const text = await fetchIcsText(url);
    host = new URL(url.replace(/^webcal:\/\//i, "https://")).hostname;
    const events = parseIcs(text, { tz: s.tz });
    if (!events.length) return { error: "That calendar has no events in it." };
    const items = icsToItems(events, s.ctx);
    if (!items.length) return { error: "Every event in that calendar is more than a month in the past, so nothing was added." };
    return store(s, { source_name: host, source_kind: "link", raw_text: null, items });
  } catch (e) {
    if (e instanceof IcsFetchError) return { error: e.message };
    return { error: "We couldn't read that calendar. Check the link and try again." };
  }
}
