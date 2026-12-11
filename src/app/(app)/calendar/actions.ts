"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { localToISO } from "@/lib/format";
import type { ActionResult } from "@/components/features/core/shared";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const fail = (error: string): ActionResult => ({ error });

export type SaveEventResult = ActionResult & { href?: string };

/**
 * Create (id = null) or update an event. Type "deadline" creates an oki_deadlines row instead
 * and returns the brief page as href.
 */
export async function saveEvent(id: string | null, fd: FormData): Promise<SaveEventResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("You are signed out. Sign in again and retry.");
  const tz = await getTz();

  const type = text(fd, "type");
  if (!["class", "exam", "event", "deadline"].includes(type)) return fail("Choose a type: deadline, exam, class or event.");
  const title = text(fd, "title");
  if (!title) return fail("Add a title, for example Studio crit.");
  const date = text(fd, "date");
  if (!DATE_RE.test(date)) return fail("Pick a date so the event shows up in your calendar.");
  const start = text(fd, "start") || (type === "deadline" ? "23:59" : "");
  if (!TIME_RE.test(start)) return fail(type === "deadline" ? "Enter the due time, for example 23:00." : "Enter the start time, for example 10:00.");
  const moduleId = text(fd, "module_id") || null;
  const notes = text(fd, "notes") || null;

  if (type === "deadline") {
    if (id) return fail("A deadline can't be edited from here. Open it and change it on its course page.");
    const { data, error } = await supabase
      .from("oki_deadlines")
      .insert({ user_id: auth.user.id, module_id: moduleId, title, due_at: localToISO(date, start, tz), notes })
      .select("id")
      .single();
    if (error || !data) return fail("We couldn't save that. Check your connection and try again.");
    revalidatePath("/calendar");
    revalidatePath("/home");
    if (moduleId) revalidatePath(`/courses/${moduleId}`);
    return { ok: true, id: data.id, href: `/briefs/${data.id}` };
  }

  const end = text(fd, "end");
  if (end && !TIME_RE.test(end)) return fail("Enter the end time as hours and minutes, for example 11:30.");
  if (end && end <= start) return fail("The end time is before the start time. Move the end later, or clear it.");
  const repeat = text(fd, "repeat") === "weekly" ? "weekly" : "none";
  const until = text(fd, "repeat_until");
  if (repeat === "weekly" && until) {
    if (!DATE_RE.test(until)) return fail("Pick the last day it repeats, or clear the date to repeat with no end.");
    if (until < date) return fail("The repeat ends before the first date. Pick a date on or after the first one.");
  }
  const row = {
    module_id: moduleId,
    title,
    kind: type as "class" | "exam" | "event",
    starts_at: localToISO(date, start, tz),
    ends_at: end ? localToISO(date, end, tz) : null,
    location: text(fd, "location") || null,
    repeat,
    repeat_until: repeat === "weekly" && until ? until : null,
    notes,
  };
  let eventId = id;
  if (id) {
    const { error } = await supabase.from("oki_events").update(row).eq("id", id);
    if (error) return fail("We couldn't save that. Check your connection and try again.");
  } else {
    const { data, error } = await supabase.from("oki_events").insert({ ...row, user_id: auth.user.id }).select("id").single();
    if (error || !data) return fail("We couldn't save that. Check your connection and try again.");
    eventId = data.id;
  }
  revalidatePath("/calendar");
  revalidatePath("/home");
  if (moduleId) revalidatePath(`/courses/${moduleId}`);
  return { ok: true, id: eventId ?? undefined, href: `/calendar/events/${eventId}` };
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("You are signed out. Sign in again and retry.");
  const { error } = await supabase.from("oki_events").delete().eq("id", id);
  if (error) return fail("We couldn't delete that. Check your connection and try again.");
  revalidatePath("/calendar");
  revalidatePath("/home");
  revalidatePath("/courses/[id]", "page");
  return { ok: true };
}
