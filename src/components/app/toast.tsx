"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import { cx } from "@/components/ui";

type Toast = { id: number; kind: "success" | "error" | "info"; text: string; action?: { label: string; onClick: () => void } };
const ToastCtx = createContext<{ show: (t: Omit<Toast, "id">) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const show = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-2), { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), t.kind === "error" ? 8000 : 5000);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cx(
              "pointer-events-auto flex min-h-[44px] items-center gap-3 rounded-full border-[1.25px] bg-surface py-2 pl-4 pr-2 text-[13px] font-medium text-ink shadow-pop",
              t.kind === "error" ? "border-danger/40" : "border-line",
            )}
          >
            {t.kind === "error" ? <AlertTriangle className="size-4 text-danger" aria-hidden /> : <CheckCircle2 className="size-4 text-accent-strong" aria-hidden />}
            <span>{t.text}</span>
            {t.action ? (
              <button type="button" onClick={t.action.onClick} className="rounded-full px-3 py-1.5 font-bold text-accent-ink hover:bg-tint-2">
                {t.action.label}
              </button>
            ) : null}
            <button type="button" aria-label="Dismiss" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-tint-2">
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error("useToast outside ToastProvider");
  return c.show;
}
