import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { AddResource } from "@/components/features/resources/add-resource";
import type { DeadlineOpt } from "@/components/features/resources/shared";

export const metadata: Metadata = { title: "Add resource · Okidesk" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function NewResourcePage(props: PageProps<"/resources/new">) {
  const sp = await props.searchParams;
  const { supabase, user } = await requireUser();
  const modules = (await getModules()).filter((m) => !m.archived);
  const { data } = await supabase.from("oki_deadlines").select("id,title,module_id").neq("status", "done").order("due_at").limit(100);
  const deadlines = (data ?? []) as DeadlineOpt[];

  const dl = one(sp.deadline);
  const deadline = UUID.test(dl) ? deadlines.find((d) => d.id === dl) : undefined;
  const mod = one(sp.module);
  const moduleId = deadline?.module_id ?? (modules.some((m) => m.id === mod) ? mod : "");

  return (
    <>
      <PageHeader title="Add resource" back={{ href: "/resources", label: "Resources" }} subtitle="Choose what you are adding." />
      <AddResource userId={user.id} modules={modules.map((m) => ({ id: m.id, name: m.name }))} deadlines={deadlines} moduleId={moduleId} deadlineId={deadline?.id ?? ""} initialMode={one(sp.mode) === "link" ? "link" : one(sp.mode) === "note" ? "note" : "file"} />
    </>
  );
}
