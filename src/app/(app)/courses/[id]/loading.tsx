import { PageHeader, SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader back={{ href: "/home", label: "Home" }} title="Course" />
      <div className="grid grid-cols-2 gap-6">
        <SkeletonRows count={4} />
        <SkeletonRows count={2} />
      </div>
    </div>
  );
}
