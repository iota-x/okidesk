"use client";
import { useRouter } from "next/navigation";
import { Chip } from "@/components/ui";

export type ChipKey = "summarize" | "find" | "doubts" | "companion" | "chat";
const CHIPS: { key: ChipKey; label: string; href: string }[] = [
  { key: "summarize", label: "Summarize", href: "/ai/summarize" },
  { key: "find", label: "Find a file", href: "/ai/find" },
  { key: "doubts", label: "Ask a doubt", href: "/ai/doubts" },
  { key: "companion", label: "Companion", href: "/ai/companion" },
  { key: "chat", label: "Just chat", href: "/ai" },
];

/** The mode row above the composer (Figma 21, 31 to 34). Each chip opens its screen. */
export function ModeChips({ active }: { active: ChipKey }) {
  const router = useRouter();
  return (
    <div role="group" aria-label="What do you want to do" className="flex flex-wrap gap-2">
      {CHIPS.map((c) => (
        <Chip key={c.key} selected={active === c.key} onClick={() => active !== c.key && router.push(c.href)}>
          {c.label}
        </Chip>
      ))}
    </div>
  );
}
