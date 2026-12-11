import type { Metadata } from "next";
import { FileUp, Link2 } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { ButtonLink, PageHeader, Row } from "@/components/ui";
import { SaveSheet, type SharedItem } from "@/components/features/resources/save-sheet";

export const metadata: Metadata = { title: "Save to Okidesk" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const first = (v: string | string[] | undefined) => all(v)[0] ?? "";

const ERRORS: Record<string, string> = {
  too_large: "That file is over 25 MB, so it wasn't saved. Compress it or upload a smaller one.",
  unreadable: "We couldn't read what was shared. Share it again, or add it here.",
};

export default async function SavePage(props: PageProps<"/resources/save">) {
  const sp = await props.searchParams;
  const { supabase } = await requireUser();
  const modules = (await getModules()).filter((m) => !m.archived).map((m) => ({ id: m.id, name: m.name }));
  const ids = all(sp.id).filter((i) => UUID.test(i)).slice(0, 10);

  let items: SharedItem[] = [];
  let draft: { kind: "link" | "note"; name: string; url?: string; text?: string } | null = null;

  if (ids.length) {
    const { data } = await supabase.from("oki_files").select("id,name,kind,mime").in("id", ids).eq("is_draft", true);
    items = (data ?? []).map((r) => ({ id: r.id, name: r.name, kind: r.kind, mime: r.mime }));
  } else {
    // A link or text shared before sign-in comes back as page parameters.
    const url = first(sp.url).slice(0, 2000);
    const text = first(sp.text).slice(0, 5000);
    const title = first(sp.title).slice(0, 200);
    if (/^https?:\/\//i.test(url)) draft = { kind: "link", name: title || url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0], url };
    else if (text || title) draft = { kind: "note", name: title || text.split("\n")[0].slice(0, 60), text };
  }

  const note = ERRORS[first(sp.error)] ?? (first(sp.lost) === "file" ? "The file you shared couldn't be carried through sign-in. Share it again now that you are signed in." : null);

  if (!items.length && !draft) {
    return (
      <>
        <PageHeader title="Save to Okidesk" back={{ href: "/resources", label: "Resources" }} subtitle={note ?? "Nothing was shared yet. Add something here, or share it from your phone's share sheet once Okidesk is installed."} />
        <div className="flex max-w-[728px] flex-col gap-2">
          <Row icon={FileUp} title="Upload file" meta="PDF, doc or image" href="/resources/new" />
          <Row icon={Link2} title="Paste link" meta="Drive, web, any site" href="/resources/new" />
        </div>
        <div className="mt-4">
          <ButtonLink href="/resources" variant="secondary">
            Cancel
          </ButtonLink>
        </div>
      </>
    );
  }
  return <SaveSheet items={items} draft={draft} modules={modules} note={note} />;
}
