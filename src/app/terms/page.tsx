import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { NamedTile } from "@/components/features/account/icon-ui";
import { createClient } from "@/lib/supabase/server";
import { CopyEmail } from "@/components/features/account/copy-email";

export const metadata: Metadata = { title: "Contact and terms" };

const CONTACT_EMAIL = "hello@okidesk.app";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[22px] border-[1.25px] border-line bg-surface px-6 py-5">
      <h3 className="text-[14px] font-bold text-ink">{title}</h3>
      <p className="mt-1 text-[13px] leading-[20px] text-ink/80">{children}</p>
    </div>
  );
}

export default async function TermsPage() {
  const { data } = await (await createClient()).auth.getUser();
  const back = data.user ? { href: "/help", label: "Help" } : { href: "/signup", label: "Sign up" };
  return (
    <div className="min-h-screen bg-bg px-6 py-12">
      <main className="mx-auto max-w-[680px]">
        <Link href={back.href} className="mb-7 -ml-1 inline-flex min-h-[44px] items-center gap-1 rounded px-1 text-[13px] font-medium text-ink hover:underline">
          <ChevronLeft className="size-3.5 text-muted" aria-hidden /> {back.label}
        </Link>
        <h1 className="text-[28px] font-bold leading-[34px] text-ink">Contact and terms</h1>
        <p className="mt-2 text-[13px] text-muted">Plain-language terms and privacy for Okidesk.</p>

        <section id="terms" aria-labelledby="terms-h" className="mt-10 scroll-mt-8">
          <h2 id="terms-h" className="section-label mb-[10px]">Terms of use</h2>
          <div className="flex flex-col gap-2">
            <Block title="Your work is yours">What you add to Okidesk (dates, files, journals, submissions) belongs to you. We only store it to run the app for you.</Block>
            <Block title="Use it fairly">Use the AI to learn and organise, not to submit work that isn&apos;t yours. Follow your college&apos;s academic honesty rules.</Block>
            <Block title="Respect collaborators">Invite only people you know and keep shared journals kind. We may suspend accounts used to harass others.</Block>
            <Block title="Submissions are on you">Okidesk reminds you to submit. It never sends work for you, and it can&apos;t guarantee a deadline is met. Always check the date with your college.</Block>
            <Block title="As is">Okidesk is a student project. It is provided as is, so keep your own copy of anything important. We may change or stop features, and will tell you in the app if that affects your data.</Block>
          </div>
        </section>

        <section id="privacy" aria-labelledby="privacy-h" className="mt-10 scroll-mt-8">
          <h2 id="privacy-h" className="section-label mb-[10px]">Privacy summary</h2>
          <div className="flex flex-col gap-2">
            <Block title="What we store">Your account details, calendar, journals, files and chats, stored in Supabase and tied to your login. Only you can read your data, plus people you share a journal with.</Block>
            <Block title="How the AI uses it">When you ask the AI something, the parts of your data it needs are sent to Google Gemini to answer. You choose what it can use in AI settings. Nothing is sent when you don&apos;t ask.</Block>
            <Block title="What we never do">We never sell your data, show ads, or share your files, journals or chats with anyone.</Block>
            <Block title="Your phone number">If you add one, it&apos;s kept on your profile only. We send no SMS.</Block>
            <Block title="You are in control">Delete your account any time from Settings. It removes your account and everything linked to it, and this can&apos;t be undone.</Block>
          </div>
        </section>

        <section id="contact" aria-labelledby="contact-h" className="mt-10 scroll-mt-8">
          <h2 id="contact-h" className="section-label mb-[10px]">Contact us</h2>
          <div className="flex items-center gap-4 rounded-[22px] border-[1.25px] border-line bg-surface px-6 py-5">
            <NamedTile icon="Mail" size={48} />
            <div>
              <p className="text-[12px] text-muted">Email us</p>
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-[20px] font-bold text-ink hover:underline">{CONTACT_EMAIL}</a>
              <p className="text-[12px] text-muted">We reply within a few working days.</p>
            </div>
          </div>
          <div className="mt-3 flex gap-3">
            <CopyEmail email={CONTACT_EMAIL} />
            <ButtonLink href={`mailto:${CONTACT_EMAIL}`} variant="primary">Open mail app</ButtonLink>
          </div>
        </section>
      </main>
    </div>
  );
}
