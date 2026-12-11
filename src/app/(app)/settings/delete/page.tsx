import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { isGuest } from "@/components/features/account/guest";
import { DeleteForm } from "@/components/features/account/delete-form";

export const metadata: Metadata = { title: "Delete account" };

export default async function DeleteAccountPage() {
  const { user } = await requireUser();
  return (
    <div>
      <PageHeader title="Delete account" back={{ href: "/settings", label: "Settings" }} />
      <DeleteForm guest={isGuest(user)} />
    </div>
  );
}
