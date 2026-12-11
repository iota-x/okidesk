"use client";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type TextareaHTMLAttributes } from "react";
import { ArrowDown, ArrowUp, Heading2, ImageIcon, ListChecks, Plus, Quote, Trash2, Type, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cx } from "@/components/ui";
import { BLOCK_TYPES, convertBlock, uid, type EditableBlockType } from "@/lib/journals";
import type { JournalBlock } from "@/lib/types";

export const BLOCK_ICONS: Record<EditableBlockType, LucideIcon> = { text: Type, heading: Heading2, checklist: ListChecks, quote: Quote };

/** Textarea that grows with its content. */
function AutoTextarea({ value, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} className={cx("block w-full resize-none overflow-hidden bg-transparent text-ink outline-none placeholder:text-muted", className)} {...rest} />;
}

type Props = {
  block: JournalBlock;
  index: number;
  count: number;
  editable: boolean;
  onChange: (b: JournalBlock) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  /** Ask the editor to focus the block's main field after the next render. */
  onFocusBlock: (id: string) => void;
};

export function BlockCard({ block, index, count, editable, onChange, onMove, onRemove, onFocusBlock }: Props) {
  const label = BLOCK_TYPES.find((t) => t.type === block.type)?.label ?? "Image";
  const keys = (e: KeyboardEvent) => {
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      onMove(e.key === "ArrowUp" ? -1 : 1);
    }
  };
  return (
    <div
      onKeyDown={editable ? keys : undefined}
      className="group relative rounded-[22px] border-[1.25px] border-line bg-surface px-5 py-3 transition-colors focus-within:border-accent-strong"
      role="group"
      aria-label={`${label} block ${index + 1} of ${count}`}
    >
      <BlockBody block={block} editable={editable} onChange={onChange} onFocusBlock={onFocusBlock} />
      {editable ? (
        <div className="absolute -top-3 right-4 flex items-center rounded-full border-[1.25px] border-line bg-surface opacity-0 shadow-sm transition-opacity focus-within:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100">
          <IconBtn label="Move up (Alt+Up)" disabled={index === 0} onClick={() => onMove(-1)} data-move={`${block.id}:-1`}>
            <ArrowUp className="size-4" strokeWidth={1.75} />
          </IconBtn>
          <IconBtn label="Move down (Alt+Down)" disabled={index === count - 1} onClick={() => onMove(1)} data-move={`${block.id}:1`}>
            <ArrowDown className="size-4" strokeWidth={1.75} />
          </IconBtn>
          <IconBtn label="Delete block" onClick={onRemove}>
            <Trash2 className="size-4" strokeWidth={1.75} />
          </IconBtn>
        </div>
      ) : null}
    </div>
  );
}

function IconBtn({ label, children, ...rest }: { label: string; children: React.ReactNode; disabled?: boolean; onClick: () => void; "data-move"?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="relative inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors after:absolute after:-inset-[3px] after:content-[''] hover:bg-tint-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-strong disabled:opacity-30 disabled:hover:bg-transparent"
      {...rest}
    >
      {children}
    </button>
  );
}

function BlockBody({ block, editable, onChange, onFocusBlock }: { block: JournalBlock; editable: boolean; onChange: (b: JournalBlock) => void; onFocusBlock: (id: string) => void }) {
  switch (block.type) {
    case "heading":
      return editable ? (
        <AutoTextarea data-field={block.id} aria-label="Heading" placeholder="Heading" value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value.replace(/\n/g, " ") })} className="text-[20px] font-bold leading-[26px]" />
      ) : (
        <h2 className="whitespace-pre-wrap text-[20px] font-bold leading-[26px] text-ink">{block.text}</h2>
      );
    case "quote":
      return editable ? (
        <AutoTextarea data-field={block.id} aria-label="Quote" placeholder="A line worth keeping" value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} className="border-l-[3px] border-accent-strong pl-4 text-[14px] italic leading-[22px]" />
      ) : (
        <blockquote className="whitespace-pre-wrap border-l-[3px] border-accent-strong pl-4 text-[14px] italic leading-[22px] text-ink">{block.text}</blockquote>
      );
    case "checklist":
      return <Checklist block={block} editable={editable} onChange={onChange} />;
    case "image":
      return (
        <div className="flex items-center gap-3 text-[13px] text-muted">
          <ImageIcon className="size-5" strokeWidth={1.75} aria-hidden />
          <span>{block.caption || "Image (can't be shown yet)"}</span>
        </div>
      );
    default:
      return <TextBlock block={block} editable={editable} onChange={onChange} onFocusBlock={onFocusBlock} />;
  }
}

function TextBlock({ block, editable, onChange, onFocusBlock }: { block: Extract<JournalBlock, { type: "text" }>; editable: boolean; onChange: (b: JournalBlock) => void; onFocusBlock: (id: string) => void }) {
  const listId = useId();
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!editable) return <p className="whitespace-pre-wrap text-[14px] leading-[22px] text-ink">{block.text}</p>;

  // "/" at the start of an empty text block opens the block menu; more letters filter it.
  const query = block.text.startsWith("/") && !/\s/.test(block.text) ? block.text.slice(1).toLowerCase() : null;
  const options = query === null ? [] : BLOCK_TYPES.filter((t) => t.label.toLowerCase().includes(query));
  const open = query !== null && options.length > 0 && dismissed !== block.text;
  const idx = Math.min(active, Math.max(options.length - 1, 0));

  const pick = (type: EditableBlockType) => {
    onChange(convertBlock({ ...block, text: "" }, type));
    onFocusBlock(block.id);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((idx + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((idx - 1 + options.length) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(options[idx].type);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDismissed(block.text);
    }
  };
  return (
    <div className="relative">
      <AutoTextarea
        data-field={block.id}
        aria-label="Text"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${idx}` : undefined}
        placeholder="Write something, or type / for blocks"
        value={block.text}
        onKeyDown={onKey}
        onChange={(e) => {
          setActive(0);
          onChange({ ...block, text: e.target.value });
        }}
        className="text-[14px] leading-[22px]"
      />
      {open ? (
        <ul id={listId} role="listbox" aria-label="Block types" className="absolute left-0 top-full z-30 mt-2 w-[240px] rounded-[18px] border-[1.25px] border-line bg-surface p-1.5 shadow-pop">
          {options.map((o, i) => {
            const Icon = BLOCK_ICONS[o.type];
            return (
              <li
                key={o.type}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === idx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o.type);
                }}
                onMouseEnter={() => setActive(i)}
                className={cx("flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[14px] px-3 text-[13px]", i === idx ? "bg-tint" : "hover:bg-tint-2")}
              >
                <Icon className="size-4 text-accent-ink" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0">
                  <span className="block font-bold text-ink">{o.label}</span>
                  <span className="block text-[12px] text-muted">{o.hint}</span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Checklist({ block, editable, onChange }: { block: Extract<JournalBlock, { type: "checklist" }>; editable: boolean; onChange: (b: JournalBlock) => void }) {
  const rootRef = useRef<HTMLUListElement>(null);
  const setItems = (items: typeof block.items) => onChange({ ...block, items });
  const focusItem = (itemId: string) => requestAnimationFrame(() => rootRef.current?.querySelector<HTMLInputElement>(`[data-item="${itemId}"]`)?.focus());
  return (
    <div>
      <ul ref={rootRef} className="flex flex-col">
        {block.items.map((it, i) => (
          <li key={it.id} className="flex items-center gap-1">
            <label className="flex size-9 shrink-0 cursor-pointer items-center justify-center">
              <span className="sr-only">Done</span>
              <input
                type="checkbox"
                checked={it.done}
                disabled={!editable}
                onChange={(e) => setItems(block.items.map((x) => (x.id === it.id ? { ...x, done: e.target.checked } : x)))}
                className="size-[18px] cursor-pointer accent-[var(--accent-strong)] disabled:cursor-default"
              />
            </label>
            {editable ? (
              <input
                data-field={i === 0 ? block.id : undefined}
                data-item={it.id}
                aria-label={`Checklist item ${i + 1}`}
                placeholder="To do"
                value={it.text}
                onChange={(e) => setItems(block.items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const n = { id: uid(), text: "", done: false };
                    setItems([...block.items.slice(0, i + 1), n, ...block.items.slice(i + 1)]);
                    focusItem(n.id);
                  } else if (e.key === "Backspace" && !it.text && block.items.length > 1) {
                    e.preventDefault();
                    setItems(block.items.filter((x) => x.id !== it.id));
                    const prev = block.items[i - 1] ?? block.items[i + 1];
                    if (prev) focusItem(prev.id);
                  }
                }}
                className={cx("h-9 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted", it.done ? "text-muted line-through" : "text-ink")}
              />
            ) : (
              <span className={cx("min-h-9 flex-1 py-1.5 text-[14px] leading-[22px]", it.done ? "text-muted line-through" : "text-ink")}>{it.text}</span>
            )}
            {editable && block.items.length > 1 ? (
              <button
                type="button"
                aria-label={`Remove item ${i + 1}`}
                onClick={() => setItems(block.items.filter((x) => x.id !== it.id))}
                className="relative inline-flex size-9 items-center justify-center rounded-full text-muted after:absolute after:-inset-[3px] after:content-[''] hover:bg-tint-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-strong"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {editable ? (
        <button
          type="button"
          onClick={() => {
            const n = { id: uid(), text: "", done: false };
            setItems([...block.items, n]);
            focusItem(n.id);
          }}
          className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-muted hover:bg-tint-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-strong"
        >
          <Plus className="size-4" strokeWidth={1.75} aria-hidden /> Add item
        </button>
      ) : null}
    </div>
  );
}
