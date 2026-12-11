"use client";
/**
 * Okidesk UI kit. Built from the Figma components:
 *   Button / Outline (55:1353), Card / Row (65:1400), Chip / Outline (65:1405),
 *   Toggle (12:1313), Nav / Hover (65:1397).
 * Every control has default, hover, focus-visible, pressed, disabled and loading states.
 * Screens must compose these instead of re-styling raw elements.
 */
import Link from "next/link";
import { clsx } from "clsx";
import { ChevronRight, ChevronLeft, Loader2, AlertTriangle, X } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { LucideIcon } from "lucide-react";

export const cx = clsx;

/* ---------------- Button ---------------- */
type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "md" | "sm" | "lg";

const btnBase =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-bold text-[13px] text-ink whitespace-nowrap select-none transition-[filter,transform,background-color,border-color] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100";
const btnVariant: Record<ButtonVariant, string> = {
  primary: "bg-primary-grad border-[1.25px] border-accent-line hover:brightness-[0.97] active:brightness-95",
  secondary: "bg-secondary-grad border-[1.25px] border-secondary-line hover:brightness-[0.98] active:brightness-95",
  outline: "bg-surface border-[1.25px] border-line hover:bg-tint-2 active:bg-tint",
  ghost: "bg-transparent hover:bg-tint-2 active:bg-tint",
  danger: "bg-danger-tint border-[1.25px] border-danger/40 text-danger hover:brightness-[0.97]",
};
const btnSize: Record<ButtonSize, string> = {
  sm: "h-9 px-4 min-w-[44px]",
  md: "h-11 px-5 min-w-[44px]",
  lg: "h-11 px-6 w-full",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: LucideIcon;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon: Icon, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(btnBase, btnVariant[variant], btnSize[size], className)}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden strokeWidth={2} /> : null}
      {children}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cx(btnBase, btnVariant[variant], btnSize[size], className)}>
      {Icon ? <Icon className="size-4" aria-hidden strokeWidth={2} /> : null}
      {children}
    </Link>
  );
}

/* ---------------- Icon tile (the mint circles/squares in Figma) ---------------- */
export function IconTile({
  icon: Icon,
  size = 36,
  shape = "circle",
  tone = "tint",
  className,
  label,
}: {
  icon?: LucideIcon;
  size?: number;
  shape?: "circle" | "square";
  tone?: "tint" | "accent" | "outline" | "danger";
  className?: string;
  label?: string;
}) {
  return (
    <span
      aria-hidden={!label}
      aria-label={label}
      style={{ width: size, height: size }}
      className={cx(
        "inline-flex shrink-0 items-center justify-center border",
        shape === "circle" ? "rounded-full" : "rounded-[4px]",
        tone === "tint" && "bg-tint border-line text-accent-ink",
        tone === "accent" && "bg-accent border-accent-line text-ink",
        tone === "outline" && "bg-surface border-accent-strong text-ink",
        tone === "danger" && "bg-danger-tint border-danger/30 text-danger",
        className,
      )}
    >
      {Icon ? <Icon style={{ width: Math.round(size * 0.5), height: Math.round(size * 0.5) }} strokeWidth={1.75} /> : null}
    </span>
  );
}

/* ---------------- Card / Row (60px pill row) ---------------- */
type RowProps = {
  title: ReactNode;
  meta?: ReactNode;
  icon?: LucideIcon;
  leading?: ReactNode;
  trailing?: ReactNode;
  badge?: ReactNode;
  chevron?: boolean;
  href?: string;
  onClick?: () => void;
  className?: string;
  tone?: "default" | "accent" | "danger" | "selected";
  ariaLabel?: string;
};

export function Row({ title, meta, icon, leading, trailing, badge, chevron, href, onClick, className, tone = "default", ariaLabel }: RowProps) {
  const interactive = Boolean(href || onClick);
  const body = (
    <>
      {leading ?? <IconTile icon={icon} tone={tone === "accent" ? "outline" : tone === "danger" ? "danger" : "tint"} />}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-bold leading-[18px] text-ink">{title}</span>
        {meta ? <span className="mt-[3px] block truncate text-[12px] font-medium leading-[16px] text-muted">{meta}</span> : null}
      </span>
      {badge}
      {trailing}
      {chevron ?? interactive ? <ChevronRight className="size-4 shrink-0 text-ink" strokeWidth={2.25} aria-hidden /> : null}
    </>
  );
  const cls = cx(
    "flex min-h-[60px] w-full items-center gap-[14px] rounded-[30px] border-[1.25px] bg-surface py-[10px] pl-[11px] pr-5",
    tone === "accent" ? "border-accent-strong" : tone === "danger" ? "border-danger/40" : tone === "selected" ? "border-accent-strong bg-tint-2" : "border-line",
    interactive && "cursor-pointer transition-colors duration-150 hover:bg-tint-2 active:bg-tint",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls} aria-label={ariaLabel}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

export function CountBadge({ n, label }: { n: number; label?: string }) {
  if (!n) return null;
  return (
    <span
      aria-label={label ?? `${n} pending`}
      className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-full border border-accent-line bg-accent text-[10px] font-bold text-ink"
    >
      {n}
    </span>
  );
}

export function StatusPill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "warn" | "danger" }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 shrink-0 items-center rounded-full border px-[10px] text-[11px] font-bold",
        tone === "neutral" && "border-line bg-surface text-muted",
        tone === "accent" && "border-accent-line bg-accent text-ink",
        tone === "warn" && "border-warn/30 bg-warn-tint text-warn",
        tone === "danger" && "border-danger/30 bg-danger-tint text-danger",
      )}
    >
      {children}
    </span>
  );
}

/* ---------------- Chip / Outline (filters, tags) ---------------- */
export function Chip({
  selected,
  onClick,
  children,
  className,
  icon: Icon,
  disabled,
}: {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cx(
        "inline-flex h-9 min-w-[44px] items-center justify-center gap-1.5 rounded-full border-[1.25px] px-4 text-[13px] transition-colors duration-150 disabled:opacity-50",
        selected
          ? "border-accent-line bg-primary-grad font-bold text-ink"
          : "border-line bg-surface font-medium text-ink hover:bg-tint-2 active:bg-tint",
        className,
      )}
    >
      {Icon ? <Icon className="size-4" strokeWidth={1.75} aria-hidden /> : null}
      {children}
    </button>
  );
}

/** Month / Agenda style segmented switch built from chips. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "inline-flex h-9 min-w-[74px] items-center justify-center rounded-full border-[1.25px] px-4 text-[13px] transition-colors duration-150",
            value === o.value ? "border-accent-line bg-primary-grad font-bold" : "border-line bg-surface font-medium hover:bg-tint-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Toggle (44x24, spring ~0.35s) ---------------- */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  loading,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-[24px] w-[44px] shrink-0 items-center rounded-full border-[1.25px] transition-colors duration-300 disabled:opacity-50",
        // 44px touch target without changing the 44x24 visual
        "before:absolute before:-inset-y-[10px] before:inset-x-0 before:content-['']",
        checked ? "border-accent-line bg-accent" : "border-line bg-surface",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "absolute top-1/2 size-[16px] -translate-y-1/2 rounded-full transition-[left,background-color] duration-[350ms] ease-spring",
          checked ? "left-[22px] bg-surface shadow-sm" : "left-[3px] bg-accent",
        )}
      />
    </button>
  );
}

/* ---------------- Form fields ---------------- */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-[6px]", className)}>
      <label htmlFor={htmlFor} className="text-[11px] font-bold text-ink/80">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertTriangle className="size-3.5" aria-hidden /> {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls =
  "h-11 w-full rounded-full border-[1.25px] border-line bg-surface px-4 text-[13px] text-ink placeholder:text-muted outline-none transition-colors duration-150 hover:border-accent-line focus:border-accent-strong focus-visible:outline-2 focus-visible:outline-accent-strong/40 disabled:opacity-50 aria-[invalid=true]:border-danger";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(inputCls, "h-auto min-h-[120px] rounded-[18px] py-3 leading-[20px]", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(inputCls, "appearance-none bg-[right_16px_center] bg-no-repeat pr-10", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%23757575' stroke-width='2'%3E%3Cpath d='M2 4l4 4 4-4'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  );
});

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

/* ---------------- Page scaffolding ---------------- */
export function PageHeader({
  title,
  back,
  actions,
  subtitle,
}: {
  title: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <header className={cx("mb-6", back ? "" : "pt-5")}>
      {back ? (
        <Link href={back.href} className="mb-7 -ml-1 inline-flex min-h-[24px] items-center gap-1 rounded px-1 text-[13px] font-medium text-ink hover:underline">
          <ChevronLeft className="size-3.5 text-muted" aria-hidden /> {back.label}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-[34px] text-ink">{title}</h1>
          {subtitle ? <p className="mt-2 text-[13px] text-muted">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-3">{actions}</div> : null}
      </div>
    </header>
  );
}

export function SectionLabel({ children, className, action }: { children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <div className={cx("mb-[10px] flex items-center justify-between", className)}>
      <h2 className="section-label">{children}</h2>
      {action}
    </div>
  );
}

/** Bottom-right primary action, as in the Figma screens (Continue / + Import). */
export function FloatingActions({ children }: { children: ReactNode }) {
  return <div className="pointer-events-none fixed bottom-12 right-12 z-20 flex gap-3 [&>*]:pointer-events-auto">{children}</div>;
}

/* ---------------- States ---------------- */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col items-start gap-3 rounded-[22px] border-[1.25px] border-dashed border-line bg-surface p-6", className)}>
      <IconTile icon={icon} />
      <div>
        <p className="text-[14px] font-bold text-ink">{title}</p>
        {body ? <p className="mt-1 max-w-[420px] text-[13px] text-muted">{body}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", problem, fix, onRetry }: { title?: string; problem: string; fix: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-[22px] border-[1.25px] border-danger/30 bg-danger-tint p-6">
      <IconTile icon={AlertTriangle} tone="danger" />
      <div>
        <p className="text-[14px] font-bold text-ink">{title}</p>
        <p className="mt-1 text-[13px] text-ink/80">{problem}</p>
        <p className="mt-1 text-[13px] text-muted">{fix}</p>
      </div>
      {onRetry ? (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function SkeletonRows({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-2", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton h-[60px] rounded-[30px]" />
      ))}
    </div>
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
