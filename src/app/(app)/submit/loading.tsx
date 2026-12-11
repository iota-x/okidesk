import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[728px] pt-5">
      <div className="skeleton mb-8 h-[34px] w-[220px] rounded-full" />
      <SkeletonRows count={4} />
    </div>
  );
}
