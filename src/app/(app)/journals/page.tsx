import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { relative } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { JournalsList, type JournalItem } from "@/components/features/journals/journals-list";
import { VerifyNotice } from "@/components/features/journals/verify-notice";
import { isGuest } from "@/components/features/account/guest";

export const metadata = { title: "Journals · Okidesk" };

export default async function JournalsPage() {
  const { supabase, user } = await requireUser();
  const modules = await getModules();
  const myEmail = (user.email ?? "").toLowerCase();

  // RLS returns my journals plus journals shared with me.
  const [{ data: rows, error }, { data: shares }] = await Promise.all([
    supabase.from("oki_journals").select("id,user_id,module_id,title,visibility,owner_name,updated_at").order("updated_at", { ascending: false }),
    supabase.from("oki_journal_shares").select("journal_id,owner_id,email,role"),
  ]);

  const now = new Date();
  const items: JournalItem[] = (rows ?? []).map((j) => {
    const mine = j.user_id === user.id;
    const own = (shares ?? []).filter((s) => s.journal_id === j.id && s.owner_id === user.id);
    const myShare = (shares ?? []).find((s) => s.journal_id === j.id && s.email === myEmail);
    const mod = mine ? modules.find((m) => m.id === j.module_id) : undefined;
    return {
      id: j.id,
      title: j.title,
      moduleId: mine ? j.module_id : null,
      moduleName: mod?.name ?? null,
      visibility: j.visibility,
      mine,
      ownerName: j.owner_name,
      sharedCount: own.length,
      role: myShare?.role ?? null,
      updated: relative(j.updated_at, now),
    };
  });

  return (
    <div className="max-w-[728px]">
      <PageHeader title="Journals" />
      {user.app_metadata?.oki_unverified && !isGuest(user) ? <VerifyNotice email={myEmail} /> : null}
      <JournalsList
        items={items}
        modules={modules.map((m) => ({ id: m.id, name: m.name }))}
        loadError={error ? "We couldn't load your journals." : null}
      />
    </div>
  );
}
