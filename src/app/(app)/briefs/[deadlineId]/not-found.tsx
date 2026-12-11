import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/home", label: "Home" }} title="Deadline not found" />
      <EmptyState
        title="We can't find that deadline"
        body="It may have been deleted, or the link is wrong. Open it again from a course or the calendar."
        action={<ButtonLink href="/home" variant="secondary">Back to Home</ButtonLink>}
        className="max-w-[540px]"
      />
    </div>
  );
}
