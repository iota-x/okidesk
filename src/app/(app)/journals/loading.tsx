import { SkeletonRows } from "@/components/ui";

export default function Loading() {
  return (
    <div className="max-w-[728px]">
      <div className="pt-5">
        <div className="skeleton h-[34px] w-[160px] rounded-full" />
      </div>
      <div className="mt-6 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-9 w-[74px] rounded-full" />
        ))}
      </div>
      <SkeletonRows count={4} className="mt-6" />
    </div>
  );
}
