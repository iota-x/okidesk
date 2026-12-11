import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { loadSubmission } from "@/components/features/submissions/data";
import { DestinationForm } from "@/components/features/submissions/destination-form";
import type { Destination } from "@/lib/types";

export const metadata = { title: "Where to hand in · Okidesk" };

export default async function DestinationPage(props: PageProps<"/submit/[id]/destination">) {
  const { id } = await props.params;
  const { sub, module } = await loadSubmission(id);
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_destinations").select("*").order("created_at", { ascending: false });
  const all = (data ?? []) as Destination[];
  // this course's destinations first, then ones without a course, then the rest
  const rank = (d: Destination) => (d.module_id && d.module_id === module?.id ? 0 : !d.module_id ? 1 : 2);
  const saved = all.filter((d) => rank(d) < 2).sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <PageHeader title="Where to hand in" back={{ href: `/submit/new?id=${sub.id}`, label: "New submission" }} subtitle="Okidesk opens this for you at hand-in time. You do the hand-in yourself." />
      <DestinationForm
        submissionId={sub.id}
        moduleId={module?.id ?? null}
        moduleName={module?.name ?? null}
        tutor={module?.tutor_email ? { name: module.tutor ?? "Tutor", email: module.tutor_email } : null}
        saved={saved}
        currentId={sub.destination_id}
        nextHref={`/submit/${sub.id}/permission`}
      />
    </>
  );
}
