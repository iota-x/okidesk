"use server";
import { revalidatePath } from "next/cache";
import { syncIcsConnection } from "@/lib/import/sync";

/** "Sync now": re-reads the calendar link and imports what changed. */
export async function syncConnection(id: string): Promise<{ error?: string; message?: string }> {
  const r = await syncIcsConnection(id);
  revalidatePath("/settings/connections");
  if ("error" in r) return { error: r.error };
  return { message: `Synced: ${r.added} added, ${r.updated} updated.` };
}
