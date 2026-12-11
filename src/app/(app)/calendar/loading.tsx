import { PageHeader, SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px]">
      <PageHeader title="Calendar" />
      <div className="grid grid-cols-[728px_1fr] gap-6">
        <div className="skeleton h-[420px] rounded-[22px]" />
        <SkeletonRows count={3} />
      </div>
    </div>
  );
}
