import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/calendar", label: "Calendar" }} title="Event not found" />
      <EmptyState
        title="We can't find that event"
        body="It may have been deleted, or the link is wrong. Pick it again from the calendar."
        action={<ButtonLink href="/calendar" variant="secondary">Back to Calendar</ButtonLink>}
        className="max-w-[540px]"
      />
    </div>
  );
}
