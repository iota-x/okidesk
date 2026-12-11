"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { localToISO } from "@/lib/format";
import { MODULE_COLORS, type ActionResult } from "@/components/features/core/shared";
import type { DeadlineStatus } from "@/lib/types";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const fail = (error: string): ActionResult => ({ error });
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, user: data.user } : null;
}
const SIGNED_OUT = "You are signed out. Sign in again and retry.";
const DB_ERR = "We couldn't save that. Check your connection and try again.";

function readModule(fd: FormData) {
  const name = text(fd, "name");
  if (!name) return { error: "Add a course name, for example Design History." };
  const email = text(fd, "tutor_email");
  if (email && !EMAIL_RE.test(email)) return { error: "That tutor email looks incomplete. Use the form name@university.edu or clear it." };
  const color = text(fd, "color");
  return {
    value: {
      name,
      code: text(fd, "code") || null,
      tutor: text(fd, "tutor") || null,
      tutor_email: email || null,
      room: text(fd, "room") || null,
      color: (MODULE_COLORS as readonly string[]).includes(color) ? color : "sky",
    },
  };
}

export async function createModule(fd: FormData): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const r = readModule(fd);
  if (!r.value) return fail(r.error!);
  const { data, error } = await s.supabase.from("oki_modules").insert({ ...r.value, user_id: s.user.id }).select("id").single();
  if (error || !data) return fail(DB_ERR);
  revalidatePath("/home");
  revalidatePath("/courses/[id]", "page");
  return { ok: true, id: data.id };
}

export async function updateModule(id: string, fd: FormData): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const r = readModule(fd);
  if (!r.value) return fail(r.error!);
  const { error } = await s.supabase.from("oki_modules").update(r.value).eq("id", id);
  if (error) return fail(DB_ERR);
  revalidatePath("/home");
  revalidatePath(`/courses/${id}`);
  return { ok: true, id };
}

export async function setModuleArchived(id: string, archived: boolean): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const { error } = await s.supabase.from("oki_modules").update({ archived }).eq("id", id);
  if (error) return fail(DB_ERR);
  revalidatePath("/home");
  revalidatePath(`/courses/${id}`);
  return { ok: true, id };
}

function readDeadline(fd: FormData, tz: string) {
  const title = text(fd, "title");
  if (!title) return { error: "Add a title, for example Essay draft." };
  const date = text(fd, "date");
  if (!DATE_RE.test(date)) return { error: "Pick the due date so it shows up in your calendar." };
  const time = text(fd, "time") || "23:59";
  if (!TIME_RE.test(time)) return { error: "Enter the due time as hours and minutes, for example 23:00." };
  return {
    value: {
      title,
      due_at: localToISO(date, time, tz),
      weight: text(fd, "weight") || null,
      module_id: text(fd, "module_id") || null,
    },
  };
}

export async function createDeadline(fd: FormData): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const r = readDeadline(fd, await getTz());
  if (!r.value) return fail(r.error!);
  const { data, error } = await s.supabase.from("oki_deadlines").insert({ ...r.value, user_id: s.user.id }).select("id").single();
  if (error || !data) return fail(DB_ERR);
  const brief = text(fd, "brief");
  if (brief) {
    const { error: be } = await s.supabase
      .from("oki_briefs")
      .insert({ user_id: s.user.id, deadline_id: data.id, module_id: r.value.module_id, title: `${r.value.title} brief`, body: brief });
    if (be) return fail("The deadline was saved, but the brief text wasn't. Open the deadline and paste the brief again.");
  }
  refreshDeadlines(r.value.module_id, data.id);
  return { ok: true, id: data.id };
}

export async function updateDeadline(id: string, fd: FormData): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const r = readDeadline(fd, await getTz());
  if (!r.value) return fail(r.error!);
  const { error } = await s.supabase.from("oki_deadlines").update(r.value).eq("id", id);
  if (error) return fail(DB_ERR);
  refreshDeadlines(r.value.module_id, id);
  return { ok: true, id };
}

export async function setDeadlineStatus(id: string, status: DeadlineStatus): Promise<ActionResult> {
  if (!["todo", "doing", "done"].includes(status)) return fail("Choose To do, Doing or Done.");
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const { data, error } = await s.supabase.from("oki_deadlines").update({ status }).eq("id", id).select("module_id").single();
  if (error || !data) return fail(DB_ERR);
  refreshDeadlines(data.module_id, id);
  return { ok: true, id };
}

export async function deleteDeadline(id: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const { data: row } = await s.supabase.from("oki_deadlines").select("module_id").eq("id", id).maybeSingle();
  const { error } = await s.supabase.from("oki_deadlines").delete().eq("id", id);
  if (error) return fail(DB_ERR);
  refreshDeadlines(row?.module_id ?? null, id);
  return { ok: true };
}

export async function saveBrief(deadlineId: string, fd: FormData): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail(SIGNED_OUT);
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return fail("The brief is empty. Paste the assignment text, or attach a file instead.");
  const { data: dl } = await s.supabase.from("oki_deadlines").select("title,module_id").eq("id", deadlineId).maybeSingle();
  if (!dl) return fail("That deadline no longer exists. Go back to your course and pick another.");
  const title = text(fd, "title") || `${dl.title} brief`;
  const { error } = await s.supabase
    .from("oki_briefs")
    .upsert({ user_id: s.user.id, deadline_id: deadlineId, module_id: dl.module_id, title, body }, { onConflict: "deadline_id" });
  if (error) return fail(DB_ERR);
  revalidatePath(`/briefs/${deadlineId}`);
  return { ok: true };
}

function refreshDeadlines(moduleId: string | null, deadlineId: string) {
  revalidatePath("/home");
  revalidatePath("/calendar");
  revalidatePath(`/briefs/${deadlineId}`);
  if (moduleId) revalidatePath(`/courses/${moduleId}`);
}
