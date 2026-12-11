"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { dateLabel, localToISO, timeLabel } from "@/lib/format";
import {
  DEFAULT_REMIND,
  REMIND_CHOICES,
  isHttpUrl,
  validateDestination,
  validateSchedule,
  type DestinationInput,
} from "@/lib/submissions";
import type { Submission } from "@/lib/types";

type Fail = { error: string };
const fail = (error: string): Fail => ({ error });
const SIGN_IN = "Your session has ended. Sign in again, then retry.";
const NOT_FOUND = "We couldn't find that submission. It may have been deleted. Go back to Submissions and start again.";

async function load(id: string) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { supabase, sub: null as Submission | null, signedIn: false };
  const { data } = await supabase.from("oki_submissions").select("*").eq("id", id).maybeSingle();
  return { supabase, sub: (data as Submission | null) ?? null, signedIn: true };
}

function done() {
  revalidatePath("/submit", "layout");
}

/** Step 10: create a draft (or update its assignment + files). */
export async function saveDraft(input: { id?: string | null; deadlineId: string; fileIds: string[] }): Promise<Fail | { id: string }> {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return fail(SIGN_IN);
  if (!input.deadlineId) return fail("Choose the assignment you are handing in.");
  const fileIds = [...new Set(input.fileIds)];
  if (fileIds.length === 0) return fail("Attach at least one file, from Resources or from your device.");

  const { data: dl } = await supabase.from("oki_deadlines").select("id,title").eq("id", input.deadlineId).maybeSingle();
  if (!dl) return fail("That assignment no longer exists. Pick another one.");
  const { data: files } = await supabase.from("oki_files").select("id").in("id", fileIds);
  if ((files?.length ?? 0) !== fileIds.length) return fail("One of the attached files is gone. Remove it and attach it again.");

  if (input.id) {
    const { sub } = await load(input.id);
    if (!sub) return fail(NOT_FOUND);
    if (sub.status !== "draft" && sub.status !== "scheduled") return fail("This submission is already finished, so its files can't change.");
    const { error } = await supabase.from("oki_submissions").update({ deadline_id: dl.id, title: dl.title, file_ids: fileIds }).eq("id", sub.id);
    if (error) return fail("We couldn't save your files. Check your connection and try again.");
    done();
    return { id: sub.id };
  }
  const { data, error } = await supabase
    .from("oki_submissions")
    .insert({ deadline_id: dl.id, title: dl.title, file_ids: fileIds })
    .select("id")
    .single();
  if (error || !data) return fail("We couldn't start this submission. Check your connection and try again.");
  done();
  return { id: data.id };
}

/** Step 11: attach a saved destination, or create one and attach it. */
export async function saveDestination(
  id: string,
  input: { destinationId: string } | { create: DestinationInput & { moduleId: string | null } },
): Promise<Fail | { ok: true; status: Submission["status"] }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  let destinationId: string;
  if ("destinationId" in input) {
    const { data } = await supabase.from("oki_destinations").select("id").eq("id", input.destinationId).maybeSingle();
    if (!data) return fail("That saved destination is gone. Pick another or add a new one.");
    destinationId = data.id;
  } else {
    const c = input.create;
    const bad = validateDestination(c);
    if (bad) return fail(bad.message);
    let dupQuery = supabase.from("oki_destinations").select("id").eq("kind", c.kind).eq("label", c.label.trim());
    dupQuery = c.moduleId ? dupQuery.eq("module_id", c.moduleId) : dupQuery.is("module_id", null);
    dupQuery = c.target?.trim() ? dupQuery.eq("target", c.target.trim()) : dupQuery.is("target", null);
    const { data: dup } = await dupQuery.limit(1).maybeSingle();
    const { data, error } = dup
      ? { data: dup, error: null }
      : await supabase
      .from("oki_destinations")
      .insert({
        module_id: c.moduleId,
        kind: c.kind,
        label: c.label.trim(),
        target: c.target?.trim() || null,
        instructions: c.instructions?.trim() || null,
      })
      .select("id")
      .single();
    if (error || !data) return fail("We couldn't save that destination. Check your connection and try again.");
    destinationId = data.id;
  }
  const { error } = await supabase.from("oki_submissions").update({ destination_id: destinationId }).eq("id", id);
  if (error) return fail("We couldn't attach the destination. Try again.");
  done();
  return { ok: true, status: sub.status };
}

/** Step 13. "now" is stored as no time + remind_minutes 0 on a draft; on an already scheduled item it becomes due immediately. */
export async function saveSchedule(
  id: string,
  input: { mode: "now" | "schedule"; date?: string; time?: string; remind?: number },
): Promise<Fail | { ok: true; next: "review" | "scheduled" | "hand-in" }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status !== "draft" && sub.status !== "scheduled") return fail("This submission is already finished, so its time can't change.");

  if (input.mode === "now") {
    const patch = sub.status === "scheduled" ? { scheduled_for: new Date().toISOString(), remind_minutes: 0 } : { scheduled_for: null, remind_minutes: 0 };
    const { error } = await supabase.from("oki_submissions").update(patch).eq("id", id);
    if (error) return fail("We couldn't save the time. Try again.");
    done();
    return { ok: true, next: sub.status === "scheduled" ? "hand-in" : "review" };
  }

  const remind = input.remind ?? DEFAULT_REMIND;
  if (!(REMIND_CHOICES as readonly number[]).includes(remind)) return fail("Choose a reminder of 10, 30 or 60 minutes.");
  if (!input.date || !input.time) return fail("Pick a date and a time for the hand-in.");
  const tz = await getTz();
  const scheduledIso = localToISO(input.date, input.time, tz);
  let due: string | null = null;
  if (sub.deadline_id) {
    const { data: dl } = await supabase.from("oki_deadlines").select("due_at").eq("id", sub.deadline_id).maybeSingle();
    due = dl?.due_at ?? null;
  }
  const bad = validateSchedule(
    scheduledIso,
    due,
    Date.now(),
    (iso) => `${dateLabel(iso, tz)}, ${timeLabel(iso, tz)}`,
  );
  if (bad) return fail(bad);
  const { error } = await supabase.from("oki_submissions").update({ scheduled_for: scheduledIso, remind_minutes: remind }).eq("id", id);
  if (error) return fail("We couldn't save the time. Try again.");
  done();
  return { ok: true, next: sub.status === "scheduled" ? "scheduled" : "review" };
}

/** Step 14: draft -> scheduled. */
export async function confirmSubmission(id: string): Promise<Fail | { ok: true; next: "scheduled" | "hand-in" }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status === "scheduled") return { ok: true, next: "scheduled" };
  if (sub.status !== "draft") return fail("This submission is already finished.");
  if (sub.file_ids.length === 0) return fail("Attach at least one file first.");
  if (!sub.destination_id) return fail("Choose where this gets handed in first.");
  const now = sub.remind_minutes === 0 && !sub.scheduled_for;
  if (!now) {
    if (!sub.scheduled_for) return fail("Choose when to hand it in first.");
    let due: string | null = null;
    if (sub.deadline_id) {
      const { data: dl } = await supabase.from("oki_deadlines").select("due_at").eq("id", sub.deadline_id).maybeSingle();
      due = dl?.due_at ?? null;
    }
    const bad = validateSchedule(sub.scheduled_for, due);
    if (bad) return fail(`${bad} Go back to the time step to change it.`);
  }
  const patch = now ? { status: "scheduled" as const, scheduled_for: new Date().toISOString() } : { status: "scheduled" as const };
  const { error } = await supabase.from("oki_submissions").update(patch).eq("id", id);
  if (error) return fail("We couldn't confirm this. Check your connection and try again.");
  done();
  return { ok: true, next: now ? "hand-in" : "scheduled" };
}

/** One-click cancel; the UI offers Undo. */
export async function cancelSubmission(id: string): Promise<Fail | { ok: true }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status !== "scheduled" && sub.status !== "draft") return fail("Only drafts and scheduled submissions can be cancelled.");
  const { error } = await supabase.from("oki_submissions").update({ status: "cancelled" }).eq("id", id);
  if (error) return fail("We couldn't cancel that. Try again.");
  done();
  return { ok: true };
}

/** Undo for cancel: back to scheduled, or to draft if it never had a time. */
export async function restoreSubmission(id: string): Promise<Fail | { ok: true }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status !== "cancelled") return { ok: true };
  const back = sub.scheduled_for ? "scheduled" : "draft";
  const { error } = await supabase.from("oki_submissions").update({ status: back }).eq("id", id);
  if (error) return fail("We couldn't undo that. Try again.");
  done();
  return { ok: true };
}

/** The only way a submission becomes 'submitted': the student says they handed it in. */
export async function markSubmitted(id: string, proofUrl?: string): Promise<Fail | { ok: true }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status === "submitted" || sub.status === "graded") return { ok: true };
  if (sub.status !== "scheduled") return fail("Schedule this submission before marking it as handed in.");
  const proof = (proofUrl ?? "").trim();
  if (proof && !isHttpUrl(proof)) return fail("The receipt link must be a web address starting with https://. Fix it, or leave it empty.");
  const { error } = await supabase
    .from("oki_submissions")
    .update({ status: "submitted", submitted_at: new Date().toISOString(), proof_url: proof || null })
    .eq("id", id);
  if (error) return fail("We couldn't save that. Check your connection and try again.");
  done();
  return { ok: true };
}

export async function saveGrade(id: string, grade: string, feedback: string): Promise<Fail | { ok: true }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status !== "submitted" && sub.status !== "graded") return fail("You can add a grade after you have handed it in.");
  const g = grade.trim();
  if (!g) return fail("Enter the grade you received, for example 68% or B+.");
  if (g.length > 40) return fail("Keep the grade short, for example 68% or B+. Put the rest in feedback.");
  const { error } = await supabase.from("oki_submissions").update({ status: "graded", grade: g, feedback: feedback.trim() || null }).eq("id", id);
  if (error) return fail("We couldn't save the grade. Try again.");
  done();
  return { ok: true };
}

export async function deleteDraft(id: string): Promise<Fail | { ok: true }> {
  const { supabase, sub, signedIn } = await load(id);
  if (!signedIn) return fail(SIGN_IN);
  if (!sub) return fail(NOT_FOUND);
  if (sub.status !== "draft") return fail("Only drafts can be deleted. Cancel a scheduled submission instead.");
  const { error } = await supabase.from("oki_submissions").delete().eq("id", id);
  if (error) return fail("We couldn't delete that draft. Try again.");
  done();
  return { ok: true };
}
