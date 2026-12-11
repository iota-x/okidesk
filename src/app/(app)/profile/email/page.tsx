import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { isGuest } from "@/components/features/account/guest";
import { EmailForm, GuestUpgradeForm } from "@/components/features/account/profile-forms";

export const metadata: Metadata = { title: "Login email" };

export default async function LoginEmailPage() {
  const { user } = await requireUser();
  const guest = isGuest(user);
  return (
    <div>
      <PageHeader title={guest ? "Keep your sample term" : "Login email"} subtitle={guest ? "Add an email and password" : undefined} back={{ href: "/profile", label: "Profile" }} />
      {guest ? <GuestUpgradeForm /> : <EmailForm email={user.email ?? ""} />}
    </div>
  );
}
