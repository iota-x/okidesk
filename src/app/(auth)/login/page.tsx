import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Log in" };

export default function Login() {
  return (
    <AuthShell>
      <h1 className="text-[30px] font-bold leading-[36px] text-ink">Welcome back</h1>
      <p className="mb-5 mt-2 text-[13px] text-muted">Log in to see what&apos;s due.</p>
      <Suspense><LoginForm /></Suspense>
    </AuthShell>
  );
}
