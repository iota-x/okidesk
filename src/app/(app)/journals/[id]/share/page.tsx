import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { ShareManager } from "@/components/features/journals/share-manager";
import type { JournalShare } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SharePage(props: PageProps<"/journals/[id]/share">) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const { supabase, user } = await requireUser();
  const { data: j } = await supabase.from("oki_journals").select("id,user_id,title,visibility").eq("id", id).maybeSingle();
  if (!j) notFound();
  if (j.user_id !== user.id) redirect(`/journals/${id}`); // only the owner manages sharing
  const { data: shares } = await supabase.from("oki_journal_shares").select("*").eq("journal_id", id).order("created_at");
  return <ShareManager journalId={id} title={j.title} initialShared={j.visibility === "shared"} initialShares={(shares ?? []) as JournalShare[]} />;
}
