import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[728px] pt-5">
      <div className="skeleton mb-8 h-9 w-64 rounded-full" />
      <div className="skeleton mb-6 h-[180px] rounded-[22px]" />
      <SkeletonRows count={3} />
    </div>
  );
}
