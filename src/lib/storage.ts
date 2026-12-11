import "server-only";
import { createClient } from "@/lib/supabase/server";

export const BUCKET = "okidesk";
export { safeName, MAX_UPLOAD_BYTES } from "@/lib/import/safe-name";

/**
 * Time-limited link to a private file. Uses the student's session, so RLS decides
 * whether they may read it. Returns null when the file is missing or not theirs.
 */
export async function signedUrl(path: string, expiresInSeconds = 3600, opts: { download?: string | boolean } = {}): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresInSeconds, opts.download ? { download: opts.download } : undefined);
  if (error || !data) return null;
  return data.signedUrl;
}
