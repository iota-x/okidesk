"use client";
import { ShieldCheck } from "lucide-react";
import { IconTile } from "@/components/ui";

/** The plain statement of what Okidesk does and doesn't do. Shown on the permission, schedule and review steps. */
export function HonestNotice({ where = "your portal", className }: { where?: string; className?: string }) {
  return (
    <div className={"flex items-start gap-3 rounded-[22px] border-[1.25px] border-accent-line bg-tint p-4 " + (className ?? "")}>
      <IconTile icon={ShieldCheck} tone="outline" size={36} />
      <p className="text-[13px] leading-[19px] text-ink">
        <span className="font-bold">Okidesk won&apos;t hand this in for you.</span> At the time you pick, we&apos;ll remind you and open {where} with your file ready. You do the hand-in, then tell us it&apos;s done.
      </p>
    </div>
  );
}
