import type { ReactNode } from "react";
import { CalendarDays, FileText, Send } from "lucide-react";

/** Left panel shared by Onboarding / Sign up / Login / Forgot password (Figma 2:2, 2:19, 2:47, 2:73). */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="relative hidden w-1/2 max-w-[720px] flex-col border-r border-divider bg-onboarding px-[60px] pb-[110px] pt-14 lg:flex">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full border border-accent-line bg-accent text-[12px] font-bold text-ink">OKI</span>
          <span className="text-[22px] font-bold text-ink">Okidesk</span>
        </div>
        <div className="mt-[130px] flex h-[380px] w-full max-w-[600px] flex-col justify-center gap-3 rounded-[22px] border-[1.25px] border-line bg-surface px-10" aria-hidden>
          <Preview icon={FileText} title="Essay draft" meta="Design History · Due Wed 11:00 PM" />
          <Preview icon={CalendarDays} title="UX Studio crit" meta="Tue 2:00 PM · Studio 3" />
          <Preview icon={Send} title="Prototype review" meta="Scheduled · reminder 30 min before" accent />
        </div>
        <h2 className="mt-auto text-[26px] font-bold leading-[32px] text-ink">Plan, write and submit, all in one place</h2>
        <p className="mt-10 text-[14px] text-muted">Calendar dates, journals, submissions and resources together in Okidesk.</p>
      </aside>
      <section className="flex flex-1 items-center px-8 lg:pl-[160px]">
        <div className="w-full max-w-[440px]">{children}</div>
      </section>
    </div>
  );
}

function Preview({ icon: Icon, title, meta, accent }: { icon: typeof FileText; title: string; meta: string; accent?: boolean }) {
  return (
    <div className={`flex h-[60px] items-center gap-[14px] rounded-[30px] border-[1.25px] bg-surface pl-[11px] ${accent ? "border-accent-strong" : "border-line"}`}>
      <span className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-tint text-accent-ink">
        <Icon className="size-[18px]" strokeWidth={1.75} />
      </span>
      <span>
        <span className="block text-[14px] font-bold text-ink">{title}</span>
        <span className="block text-[12px] font-medium text-muted">{meta}</span>
      </span>
    </div>
  );
}
