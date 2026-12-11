import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ButtonLink } from "@/components/ui";
import { GuestLink } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Welcome" };

export default function Welcome() {
  return (
    <AuthShell>
      <h1 className="text-[30px] font-bold leading-[36px] text-ink">Welcome</h1>
      <p className="mb-8 mt-4 text-[13px] text-muted">Your classes, notes and submissions in one personal space.</p>
      <div className="flex flex-col gap-3">
        <ButtonLink href="/signup" variant="primary" size="lg">Get started</ButtonLink>
        <ButtonLink href="/login" variant="secondary" size="lg">I already have an account</ButtonLink>
      </div>
      <GuestLink />
    </AuthShell>
  );
}
