import { FileText, FileImage, Link2, StickyNote, File as FileIcon, type LucideIcon } from "lucide-react";
import type { OkiFile } from "@/lib/types";

/** What the client needs of a stored resource. Notes carry their text; files carry a short extract only. */
export type ResourceVM = Pick<OkiFile, "id" | "name" | "kind" | "url" | "mime" | "size" | "module_id" | "deadline_id" | "is_draft" | "created_at" | "tags"> & {
  text: string;
  hasFile: boolean;
  /** Used as a brief: oki_briefs.file_id points at it, or it is a note on a deadline that has a brief. */
  isBrief: boolean;
};

export type ModuleOpt = { id: string; name: string };
export type DeadlineOpt = { id: string; title: string; module_id: string | null };

export function iconFor(f: Pick<OkiFile, "kind" | "mime" | "name">): LucideIcon {
  if (f.kind === "link") return Link2;
  if (f.kind === "note") return StickyNote;
  if (f.mime?.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name)) return FileImage;
  if (f.mime === "application/pdf" || /\.(pdf|docx?|txt)$/i.test(f.name)) return FileText;
  return FileIcon;
}

export function kindLabel(f: Pick<OkiFile, "kind" | "mime" | "name">) {
  if (f.kind === "link") return "Link";
  if (f.kind === "note") return "Note";
  if (f.mime === "application/pdf" || /\.pdf$/i.test(f.name)) return "PDF";
  if (f.mime?.startsWith("image/")) return "Image";
  if (/\.docx?$/i.test(f.name)) return "Document";
  return "File";
}

export const FILTERS = [
  { key: "all", label: "All" },
  { key: "brief", label: "Brief" },
  { key: "pdf", label: "PDF" },
  { key: "links", label: "Links" },
  { key: "notes", label: "Notes" },
] as const;
/** The chips above, plus two filters reachable by URL only. */
export type FilterKey = (typeof FILTERS)[number]["key"] | "recent" | "drafts";
export const FILTER_KEYS: FilterKey[] = ["all", "brief", "pdf", "links", "notes", "recent", "drafts"];

export const isPdf = (f: Pick<OkiFile, "mime" | "name">) => f.mime === "application/pdf" || /\.pdf$/i.test(f.name);
