import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/home", label: "Home" }} title="Course not found" />
      <EmptyState
        title="We can't find that course"
        body="It may have been deleted, or the link is wrong. Pick a course from Home."
        action={<ButtonLink href="/home" variant="secondary">Back to Home</ButtonLink>}
        className="max-w-[540px]"
      />
    </div>
  );
}
