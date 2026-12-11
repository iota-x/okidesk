"use client";
// Components that need hooks. Re-exported from ./index, import from "@/components/ui".
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Checkbox({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; id?: string }) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <label htmlFor={cid} className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[13px] text-ink">
      <input id={cid} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="inline-flex size-[22px] items-center justify-center rounded-full border-[1.25px] border-line bg-surface transition-colors peer-checked:border-accent-line peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent-strong"
      >
        {checked ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M1.5 5.2l2.2 2.2L8.5 2.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
      </span>
      <span>{label}</span>
    </label>
  );
}

/* ---------------- Modal (centered card over dimmed backdrop, Figma 19) ---------------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  width = 540,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: number;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      style={{ width }}
      className="m-auto max-h-[85vh] max-w-[calc(100vw-32px)] rounded-[22px] border-[1.25px] border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-overlay"
    >
      <div className="flex max-h-[85vh] flex-col">
        <div className="flex items-start justify-between gap-4 px-8 pt-8">
          <h2 className="text-[20px] font-bold leading-[26px]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-tint-2">
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-8 pb-2 pt-5">{children}</div>
        {footer ? <div className="flex flex-col gap-3 px-8 pb-8 pt-4">{footer}</div> : <div className="h-6" />}
      </div>
    </dialog>
  );
}
