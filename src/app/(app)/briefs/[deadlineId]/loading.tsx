import { PageHeader, SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[728px]">
      <PageHeader back={{ href: "/calendar", label: "Back" }} title="Brief" />
      <SkeletonRows count={3} />
    </div>
  );
}
