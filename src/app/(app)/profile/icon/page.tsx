import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/data";
import { IconPicker } from "@/components/features/account/profile-forms";

export const metadata: Metadata = { title: "Change icon" };

export default async function ChangeIconPage() {
  const p = await getProfile();
  return (
    <div>
      <PageHeader title="Change icon" back={{ href: "/profile", label: "Profile" }} />
      <IconPicker current={p.icon} />
    </div>
  );
}
