import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isReadyToHandIn } from "@/lib/submissions";
import type { Submission } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Scheduled submissions whose reminder time has passed and that are not handed in yet.
 * The browser polls this every minute (SubmissionReminders).
 */
export async function GET() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "Sign in to see reminders." }, { status: 401 });
  const { data, error } = await supabase
    .from("oki_submissions")
    .select("id,title,scheduled_for,remind_minutes,status,deadline_id")
    .eq("status", "scheduled")
    .not("scheduled_for", "is", null)
    .order("scheduled_for");
  if (error) return NextResponse.json({ error: "Couldn't load reminders." }, { status: 500 });
  const now = Date.now();
  const due = ((data ?? []) as Pick<Submission, "id" | "title" | "scheduled_for" | "remind_minutes" | "status" | "deadline_id">[]).filter((s) => isReadyToHandIn(s, now));
  return NextResponse.json({ now: new Date(now).toISOString(), items: due.map((s) => ({ id: s.id, title: s.title, scheduled_for: s.scheduled_for, remind_minutes: s.remind_minutes })) });
}
