"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";

/** Removes the connection. Events already imported from it stay in the calendar. */
export async function disconnectConnection(id: string): Promise<{ error?: string }> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("oki_connections").delete().eq("id", id);
  if (error) return { error: "We couldn't disconnect that account. Check your connection and try again." };
  revalidatePath("/settings/connections");
  revalidatePath("/profile");
  return {};
}
