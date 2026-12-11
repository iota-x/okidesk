import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px]">
      <div className="skeleton mb-7 h-4 w-24 rounded-full" />
      <div className="skeleton h-[34px] w-[320px] rounded-full" />
      <div className="mt-8 grid grid-cols-2 gap-6">
        <SkeletonRows count={3} />
        <SkeletonRows count={2} />
      </div>
    </div>
  );
}
