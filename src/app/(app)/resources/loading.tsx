import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[1104px] pt-5">
      <div className="skeleton mb-6 h-9 w-48 rounded-full" />
      <div className="skeleton mb-4 h-11 rounded-full" />
      <div className="skeleton mb-6 h-9 w-96 rounded-full" />
      <SkeletonRows count={5} />
    </div>
  );
}
