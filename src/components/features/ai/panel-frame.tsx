import Link from "next/link";
import type { ReactNode } from "react";
import { Settings2, Sparkles } from "lucide-react";
import { IconTile } from "@/components/ui";

/** The white card of Figma 21: header with the settings gear, then the body. */
export function PanelFrame({ children }: { children: ReactNode }) {
  return (
    <section aria-label="AI chat" className="flex h-full min-h-0 flex-col rounded-[22px] border-[1.25px] border-line bg-surface">
      <header className="flex items-center gap-3 px-5 pt-5">
        <IconTile icon={Sparkles} size={40} tone="accent" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[16px] font-bold leading-[20px] text-ink">AI Chat</h1>
          <p className="text-[11px] leading-[14px] text-muted">Ask me anything</p>
        </div>
        <Link href="/ai/settings" aria-label="AI settings" title="AI settings" className="inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-tint-2 active:bg-tint">
          <IconTile icon={Settings2} size={38} tone="tint" />
        </Link>
      </header>
      {children}
    </section>
  );
}

/** An assistant-style note bubble (greetings and hints). */
export function AssistantNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <IconTile icon={Sparkles} size={28} tone="outline" className="mt-1" />
      <div className="max-w-[560px] rounded-[22px] border-[1.25px] border-line bg-tint px-5 py-3 text-[14px] leading-[21px] text-ink">{children}</div>
    </div>
  );
}
