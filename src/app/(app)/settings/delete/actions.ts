"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type DeleteState = { error?: string } | undefined;
const BUCKET = "okidesk";

/** Lists every object under a prefix (folders have id === null) using the student's own session. */
async function listAll(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], prefix: string, depth = 0): Promise<string[]> {
  if (depth > 6) return [];
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    if (!data?.length) break;
    for (const o of data) {
      if (o.id) out.push(`${prefix}/${o.name}`);
      else out.push(...(await listAll(supabase, `${prefix}/${o.name}`, depth + 1)));
    }
    if (data.length < 1000) break;
  }
  return out;
}

export async function deleteAccount(_: DeleteState, form: FormData): Promise<DeleteState> {
  if (String(form.get("confirm") ?? "").trim() !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };
  const { supabase, user } = await requireUser();

  try {
    const paths = await listAll(supabase, user.id);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
      if (error) throw error;
    }
  } catch {
    return { error: "We couldn't remove your files, so nothing was deleted. Try again in a minute." };
  }

  // The only admin use here: delete the CURRENT user. Cascades every oki_* row.
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Your files were removed but we couldn't delete the account itself. Try again, or email hello@okidesk.app." };

  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    /* the user is already gone; the proxy clears the dead session */
  }
  redirect("/welcome?deleted=1");
}
