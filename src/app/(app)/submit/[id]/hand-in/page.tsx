import { redirect } from "next/navigation";
import { PageHeader, ButtonLink } from "@/components/ui";
import { EmptyNote } from "@/components/features/submissions/bits";
import { loadSubmission } from "@/components/features/submissions/data";
import { HandInScreen } from "@/components/features/submissions/hand-in";
import { dateLabel, timeLabel } from "@/lib/format";

export const metadata = { title: "Time to hand in · Okidesk" };

export default async function HandInPage(props: PageProps<"/submit/[id]/hand-in">) {
  const { id } = await props.params;
  const { sub, deadline, destination, files, tz } = await loadSubmission(id);
  if (sub.status === "draft") redirect(`/submit/${sub.id}/review`);
  if (sub.status === "cancelled") redirect("/submit/history");
  if (sub.status === "submitted" || sub.status === "graded") {
    return (
      <>
        <PageHeader title={sub.title} back={{ href: "/submit/history", label: "Submissions" }} />
        <EmptyNote
          icon="done"
          title="Already handed in"
          body={sub.submitted_at ? `You marked this as handed in on ${dateLabel(sub.submitted_at, tz)}, ${timeLabel(sub.submitted_at, tz)}.` : "You marked this as handed in."}
          action={<ButtonLink href="/submit/history">Back to submissions</ButtonLink>}
        />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Time to hand in" back={{ href: "/submit/history", label: "Submissions" }} subtitle={`${sub.title}. Okidesk won't hand this in for you: download, open the destination, and submit it yourself.`} />
      <HandInScreen
        id={sub.id}
        title={sub.title}
        dueIso={deadline?.due_at ?? null}
        tz={tz}
        files={files.map((f) => ({ id: f.id, name: f.name, kind: f.kind, url: f.url, storage_path: f.storage_path, size: f.size }))}
        destination={destination ? { kind: destination.kind, label: destination.label, target: destination.target, instructions: destination.instructions } : null}
      />
    </>
  );
}
