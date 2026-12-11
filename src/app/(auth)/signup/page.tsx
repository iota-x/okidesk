import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignUp() {
  return (
    <AuthShell>
      <h1 className="text-[30px] font-bold leading-[36px] text-ink">Create account</h1>
      <p className="mb-5 mt-2 text-[13px] text-muted">It takes under a minute. No confirmation email needed.</p>
      <SignUpForm />
    </AuthShell>
  );
}
