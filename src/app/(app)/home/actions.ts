"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { seedSampleTerm } from "@/lib/seed";
import type { ActionResult } from "@/components/features/core/shared";

/** Loads the made-up sample term. Only allowed when the student has no courses yet. */
export async function loadSampleTerm(): Promise<ActionResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "You are signed out. Sign in again and retry." };
  const { count, error } = await supabase.from("oki_modules").select("id", { count: "exact", head: true });
  if (error) return { error: "We couldn't check your courses. Check your connection and try again." };
  if ((count ?? 0) > 0) return { error: "You already have courses, so the sample term was not loaded." };
  await seedSampleTerm(supabase, data.user.id);
  revalidatePath("/home");
  revalidatePath("/calendar");
  return { ok: true };
}
