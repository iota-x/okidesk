"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isAccent } from "@/lib/theme";

type Res = { error?: string };
const FAIL = "We couldn't save that. Check your connection and try again.";

export async function saveAppearance(patch: { theme?: string; accent?: string }): Promise<Res> {
  const update: Record<string, string> = {};
  if (patch.theme !== undefined) {
    if (!["light", "dark", "system"].includes(patch.theme)) return { error: "Unknown theme. Pick light, dark or match system." };
    update.theme = patch.theme;
  }
  if (patch.accent !== undefined) {
    if (!isAccent(patch.accent)) return { error: "Unknown colour. Pick one from the palette." };
    update.accent = patch.accent;
  }
  if (!Object.keys(update).length) return {};
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("oki_profiles").update(update).eq("id", user.id);
  if (error) return { error: FAIL };
  revalidatePath("/", "layout");
  return {};
}

const TOGGLES = ["deadlines", "submissions", "mentions", "ai_tips"] as const;

async function mergeNotify(patch: Record<string, unknown>): Promise<Res> {
  const { supabase, user } = await requireUser();
  const { data, error: readErr } = await supabase.from("oki_profiles").select("notify").eq("id", user.id).single();
  if (readErr) return { error: FAIL };
  const next = { ...(data?.notify as Record<string, unknown>), ...patch };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  const { error } = await supabase.from("oki_profiles").update({ notify: next }).eq("id", user.id);
  if (error) return { error: FAIL };
  revalidatePath("/settings");
  return {};
}

export async function saveNotifyToggle(key: string, value: boolean): Promise<Res> {
  if (!(TOGGLES as readonly string[]).includes(key)) return { error: "Unknown notification setting." };
  return mergeNotify({ [key]: Boolean(value) });
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** from/to as "HH:MM", or both empty to switch quiet hours off. */
export async function saveQuietHours(from: string, to: string): Promise<Res> {
  if (!from && !to) return mergeNotify({ quiet_from: undefined, quiet_to: undefined });
  if (!TIME.test(from) || !TIME.test(to)) return { error: "Enter both times, e.g. 22:00 and 07:00." };
  if (from === to) return { error: "Start and end can't be the same time. Pick different times." };
  return mergeNotify({ quiet_from: from, quiet_to: to });
}
