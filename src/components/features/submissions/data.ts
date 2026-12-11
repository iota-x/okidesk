import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { getTz } from "@/lib/server-tz";
import type { Deadline, Destination, Module, OkiFile, Submission } from "@/lib/types";

export type LoadedSubmission = {
  sub: Submission;
  deadline: Deadline | null;
  module: Module | null;
  destination: Destination | null;
  files: OkiFile[];
  tz: string;
  userId: string;
};

/** Everything one submission screen needs, or a 404 if it isn't the student's. */
export async function loadSubmission(id: string): Promise<LoadedSubmission> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("oki_submissions").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const sub = data as Submission;
  const [dl, dest, files, modules, tz] = await Promise.all([
    sub.deadline_id ? supabase.from("oki_deadlines").select("*").eq("id", sub.deadline_id).maybeSingle() : Promise.resolve({ data: null }),
    sub.destination_id ? supabase.from("oki_destinations").select("*").eq("id", sub.destination_id).maybeSingle() : Promise.resolve({ data: null }),
    sub.file_ids.length ? supabase.from("oki_files").select("*").in("id", sub.file_ids) : Promise.resolve({ data: [] }),
    getModules(),
    getTz(),
  ]);
  const deadline = (dl.data as Deadline | null) ?? null;
  const order = new Map(sub.file_ids.map((f, i) => [f, i]));
  const fileRows = ((files.data ?? []) as OkiFile[]).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return {
    sub,
    deadline,
    module: modules.find((m) => m.id === deadline?.module_id) ?? null,
    destination: (dest.data as Destination | null) ?? null,
    files: fileRows,
    tz,
    userId: user.id,
  };
}
