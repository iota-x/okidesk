import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Set a new password" };

export default function Reset() {
  return (
    <AuthShell>
      <h1 className="text-[30px] font-bold leading-[36px] text-ink">Set a new password</h1>
      <p className="mb-5 mt-2 text-[13px] text-muted">Choose something you haven&apos;t used before.</p>
      <ResetForm />
    </AuthShell>
  );
}
