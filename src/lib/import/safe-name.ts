/** A filename that is safe inside a storage path (no slashes, no odd characters). Works on server and client. */
export function safeName(name: string) {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/^\.+/, "");
  return (cleaned || "file").slice(-120);
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
