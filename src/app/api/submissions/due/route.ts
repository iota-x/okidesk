import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isReadyToHandIn } from "@/lib/submissions";
import type { Submission } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Scheduled submissions whose reminder time has passed and that are not handed in yet.
 * The browser polls this every minute (SubmissionReminders).
 */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "Sign in to see reminders." }, { status: 401 });
  const { data, error } = await supabase
    .from("oki_submissions")
    .select("id,title,scheduled_for,remind_minutes,status,deadline_id,file_ids")
    .eq("status", "scheduled")
    .not("scheduled_for", "is", null)
    .order("scheduled_for");
  if (error) return NextResponse.json({ error: "Couldn't load reminders." }, { status: 500 });
  const now = Date.now();
  const all = ((data ?? []) as Pick<Submission, "id" | "title" | "scheduled_for" | "remind_minutes" | "status" | "deadline_id" | "file_ids">[]);
  // Dev only: ?demo=1 returns the soonest scheduled item as if it were due, to preview the reminder card.
  const demo = process.env.NODE_ENV !== "production" && new URL(req.url).searchParams.get("demo") === "1";
  const due = demo ? all.slice(0, 1) : all.filter((s) => isReadyToHandIn(s, now));
  const firstIds = due.map((s) => s.file_ids?.[0]).filter((x): x is string => Boolean(x));
  const { data: files } = firstIds.length ? await supabase.from("oki_files").select("id,name").in("id", firstIds) : { data: [] as { id: string; name: string }[] };
  const names = new Map((files ?? []).map((f) => [f.id, f.name]));
  return NextResponse.json({ now: new Date(now).toISOString(), items: due.map((s) => ({ id: s.id, title: s.title, file_name: (s.file_ids?.[0] && names.get(s.file_ids[0])) || null, scheduled_for: s.scheduled_for, remind_minutes: s.remind_minutes })) });
}
