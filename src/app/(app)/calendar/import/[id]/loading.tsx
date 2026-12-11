import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[728px] pt-5">
      <div className="skeleton mb-6 h-9 w-72 rounded-full" />
      <SkeletonRows count={5} />
    </div>
  );
}
