import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/data";
import { splitPhone } from "@/components/features/account/phone";
import { PhoneForm } from "@/components/features/account/profile-forms";

export const metadata: Metadata = { title: "Phone number" };

export default async function PhonePage() {
  const p = await getProfile();
  const { code, number } = splitPhone(p.phone);
  return (
    <div>
      <PageHeader title={p.phone ? "Phone number" : "Add phone number"} back={{ href: "/profile", label: "Profile" }} />
      <PhoneForm code={code} number={number} hasPhone={!!p.phone} />
    </div>
  );
}
