import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <AuthShell>
      <h1 className="text-[30px] font-bold leading-[36px] text-ink">Forgot password</h1>
      <p className="mb-5 mt-2 text-[13px] text-muted">Enter your email and we&apos;ll send you a link to set a new password.</p>
      <Suspense><ForgotForm /></Suspense>
    </AuthShell>
  );
}
