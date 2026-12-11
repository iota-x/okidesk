import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px] pt-5">
      <div className="skeleton mb-10 h-[34px] w-[160px] rounded-full" />
      <SkeletonRows count={4} className="max-w-[540px]" />
    </div>
  );
}
