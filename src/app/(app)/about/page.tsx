import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { IconRow } from "@/components/features/account/icon-ui";
import pkg from "../../../../package.json";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto flex max-w-[352px] flex-col items-center pt-10 text-center">
      <span className="inline-flex size-24 items-center justify-center rounded-[22px] border-[1.25px] border-accent-line bg-accent text-[28px] font-bold text-ink">OKI</span>
      <h1 className="mt-6 text-[28px] font-bold leading-[34px] text-ink">Okidesk</h1>
      <p className="mt-1 text-[13px] text-muted">Version {pkg.version}</p>
      <p className="mt-5 text-[13px] leading-[20px] text-ink/85">
        Okidesk keeps your timetable, deadlines, briefs, files, journals and submissions together, with an assistant that only knows what you let it see.
      </p>
      <div className="mt-8 flex w-full flex-col gap-2 text-left">
        <IconRow title="Terms of use" icon="FileText" href="/terms#terms" />
        <IconRow title="Privacy summary" icon="ShieldCheck" href="/terms#privacy" />
        <IconRow title="Help" icon="HelpCircle" href="/help" />
        <IconRow title="Contact us" icon="Mail" href="/terms#contact" />
      </div>
      <p className="mt-8 text-[12px] text-muted">Designed by Aaheli Banerjee</p>
      <ButtonLink href="/profile" variant="secondary" className="mt-6 w-full">
        Back to profile
      </ButtonLink>
    </div>
  );
}
