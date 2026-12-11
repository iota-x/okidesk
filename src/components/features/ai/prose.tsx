import { Fragment, type ReactNode } from "react";

/** Inline **bold** and `code` only. Everything else is plain text (React escapes it). */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i} className="font-bold">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={i} className="rounded bg-tint-2 px-1 py-0.5 text-[12px]">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Block = { kind: "p"; text: string } | { kind: "ul" | "ol"; items: string[] };

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (ol) {
      if (last?.kind === "ol") last.items.push(ol[1]);
      else blocks.push({ kind: "ol", items: [ol[1]] });
    } else if (ul) {
      if (last?.kind === "ul") last.items.push(ul[1]);
      else blocks.push({ kind: "ul", items: [ul[1]] });
    } else {
      blocks.push({ kind: "p", text: line.replace(/^#{1,4}\s+(.*)$/, "**$1**") });
    }
  }
  return blocks;
}

export function Prose({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className="flex flex-col gap-2 text-[14px] leading-[21px] text-ink">
      {blocks.map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>{inline(b.text)}</p>
        ) : b.kind === "ol" ? (
          <ol key={i} className="ml-5 list-decimal space-y-1 marker:font-bold">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>
        ) : (
          <ul key={i} className="ml-5 list-disc space-y-1">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>
        ),
      )}
    </div>
  );
}
