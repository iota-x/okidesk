import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/supabase/server";
import type { Module, Profile } from "@/lib/types";

/** Profile of the signed-in student (created on first visit if missing). */
export const getProfile = cache(async (): Promise<Profile> => {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("oki_profiles").select("*").eq("id", user.id).maybeSingle();
  if (data) return data as Profile;
  const name = (user.user_metadata?.name as string) || user.email?.split("@")[0] || "";
  const { data: created } = await supabase.from("oki_profiles").insert({ id: user.id, name }).select("*").single();
  return created as Profile;
});

export const getModules = cache(async (): Promise<Module[]> => {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_modules").select("*").eq("archived", false).order("created_at");
  return (data ?? []) as Module[];
});

export function moduleName(modules: Module[], id: string | null | undefined) {
  return modules.find((m) => m.id === id)?.name ?? null;
}
