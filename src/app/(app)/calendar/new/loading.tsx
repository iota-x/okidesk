import { PageHeader, SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/calendar", label: "Calendar" }} title="Add event" />
      <div className="max-w-[540px]">
        <SkeletonRows count={4} />
      </div>
    </div>
  );
}
