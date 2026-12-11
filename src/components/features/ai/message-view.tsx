"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BookOpen, CalendarClock, CalendarDays, Check, FileText, ListChecks, NotebookPen, Plus, Send, Sparkles, type LucideIcon } from "lucide-react";
import { Button, IconTile, Row, SectionLabel, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { splitContent, type Proposal } from "@/lib/ai/proposals";
import { groupSources, TYPE_LABEL, type RichSource } from "@/lib/ai/sources";
import type { Message, Source } from "@/lib/types";
import { applyProposal } from "@/app/(app)/ai/actions";
import { Prose } from "./prose";

export const TYPE_ICON: Record<Source["type"], LucideIcon> = {
  deadline: CalendarClock,
  event: CalendarDays,
  file: FileText,
  brief: FileText,
  journal: NotebookPen,
  module: BookOpen,
  submission: Send,
};

function AssistantMark() {
  return <IconTile icon={Sparkles} size={28} tone="outline" className="mt-1" />;
}

export function Typing() {
  return (
    <div role="status" aria-label="The assistant is typing" className="flex items-start gap-3">
      <AssistantMark />
      <div className="flex h-[44px] items-center gap-1.5 rounded-[22px] border-[1.25px] border-line bg-tint px-5">
        {[0, 1, 2].map((i) => (
          <span key={i} aria-hidden className="size-[7px] animate-pulse rounded-full bg-accent-strong" style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </div>
    </div>
  );
}

export function SourceChips({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Sources">
      <span className="text-[12px] font-bold text-muted">From:</span>
      {sources.map((s) => {
        const Icon = TYPE_ICON[s.type] ?? FileText;
        const cls = "inline-flex h-9 max-w-[240px] items-center gap-1.5 rounded-full border-[1.25px] border-line bg-surface px-3 text-[12px] font-medium text-ink";
        const inner = (
          <>
            <Icon className="size-3.5 shrink-0 text-accent-ink" strokeWidth={1.75} aria-hidden />
            <span className="truncate">{s.title}</span>
            <span className="sr-only"> ({TYPE_LABEL[s.type]})</span>
          </>
        );
        return s.href ? (
          <Link key={`${s.type}:${s.id}`} href={s.href} title={`${TYPE_LABEL[s.type]}: ${s.title}`} className={cx(cls, "transition-colors hover:bg-tint-2 active:bg-tint")}>
            {inner}
          </Link>
        ) : (
          <span key={`${s.type}:${s.id}`} title={`${TYPE_LABEL[s.type]}: ${s.title}`} className={cls}>
            {inner}
          </span>
        );
      })}
    </div>
  );
}

function ProposalButton({ messageId, index, p }: { messageId: string; index: number; p: Proposal }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<{ href?: string } | null>(p.applied ? { href: p.href } : null);
  const Icon = p.kind === "create_deadline" ? Plus : ListChecks;
  if (done)
    return (
      <div className="flex items-center gap-2">
        <Button variant="outline" disabled icon={Check}>{p.kind === "create_deadline" ? "Deadline created" : "Plan saved"}</Button>
        {done.href ? <Link href={done.href} className="inline-flex min-h-[44px] items-center px-2 text-[13px] font-bold text-accent-ink underline-offset-2 hover:underline">Open</Link> : null}
      </div>
    );
  return (
    <Button
      variant="primary"
      icon={Icon}
      loading={pending}
      disabled={messageId.startsWith("tmp-")}
      onClick={() =>
        start(async () => {
          const r = await applyProposal(messageId, index);
          if ("error" in r && r.error) {
            toast({ kind: "error", text: r.error });
            return;
          }
          const ok = r as { href?: string; message: string };
          setDone({ href: ok.href });
          toast({ kind: "success", text: ok.message, action: ok.href ? { label: "Open", onClick: () => router.push(ok.href!) } : undefined });
        })
      }
    >
      {p.label}
    </Button>
  );
}

/** One chat message. variant "find" lists the sources as result rows instead of chips. */
export function MessageView({ m, variant = "chat" }: { m: Message; variant?: "chat" | "find" }) {
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[480px] whitespace-pre-wrap rounded-[22px] border-[1.25px] border-accent-line bg-primary-grad px-5 py-3 text-[14px] leading-[21px] text-ink">{m.content}</p>
      </div>
    );
  }
  const { text, proposals } = splitContent(m.content);
  const sources = (m.sources ?? []) as RichSource[];
  return (
    <div className="flex items-start gap-3">
      <AssistantMark />
      <div className="min-w-0 max-w-[600px] flex-1">
        <div className="rounded-[22px] border-[1.25px] border-line bg-tint px-5 py-3">
          <Prose text={text} />
        </div>
        {variant === "find" && sources.length ? (
          <div className="mt-4 flex flex-col gap-4">
            {groupSources(sources).map((g) => (
              <section key={g.label} aria-label={g.label}>
                <SectionLabel>{g.label}</SectionLabel>
                <div className="flex flex-col gap-2">
                  {g.items.map((s) => (
                    <Row key={`${s.type}:${s.id}`} icon={TYPE_ICON[s.type]} title={s.title} meta={s.meta ?? TYPE_LABEL[s.type]} href={s.href} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <SourceChips sources={sources} />
        )}
        {proposals.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {proposals.map((p, i) => (
              <ProposalButton key={i} messageId={m.id} index={i} p={p} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
