import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[900px]">
      <div className="skeleton mb-7 h-4 w-20 rounded-full" />
      <div className="skeleton h-[34px] w-[320px] rounded-full" />
      <div className="skeleton mt-8 h-[360px] rounded-[22px]" />
      <SkeletonRows count={2} className="mt-6" />
    </div>
  );
}
