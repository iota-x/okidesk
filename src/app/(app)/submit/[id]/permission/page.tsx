import { PageHeader } from "@/components/ui";
import { loadSubmission } from "@/components/features/submissions/data";
import { PermissionForm } from "@/components/features/submissions/permission-form";
import { destinationKindLabel } from "@/lib/submissions";

export const metadata = { title: "What Okidesk will do · Okidesk" };

export default async function PermissionPage(props: PageProps<"/submit/[id]/permission">) {
  const { id } = await props.params;
  const { sub, destination } = await loadSubmission(id);
  const dest = destination ? destination.label : "your destination";
  return (
    <>
      <PageHeader title="What Okidesk will do" back={{ href: `/submit/${sub.id}/destination`, label: "Where to hand in" }} subtitle={destination ? `Handing in to ${destination.label} (${destinationKindLabel(destination.kind)})` : undefined} />
      <PermissionForm submissionId={sub.id} destLabel={dest} />
    </>
  );
}
