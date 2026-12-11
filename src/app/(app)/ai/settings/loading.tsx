import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px]" aria-busy="true" aria-label="Loading AI settings">
      <div className="skeleton mb-12 mt-12 h-9 w-48 rounded-full" />
      <div className="grid grid-cols-2 gap-6">
        <SkeletonRows count={5} />
        <SkeletonRows count={3} />
      </div>
    </div>
  );
}
