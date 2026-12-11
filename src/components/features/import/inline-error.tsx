import { AlertTriangle } from "lucide-react";

export function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-[18px] border-[1.25px] border-danger/30 bg-danger-tint px-4 py-3 text-[13px] font-medium text-ink">
      <AlertTriangle className="mt-px size-4 shrink-0 text-danger" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
