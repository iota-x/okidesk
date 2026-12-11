import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/data";
import { NameForm } from "@/components/features/account/profile-forms";

export const metadata: Metadata = { title: "Edit name" };

export default async function EditNamePage() {
  const p = await getProfile();
  return (
    <div>
      <PageHeader title="Edit name" back={{ href: "/profile", label: "Profile" }} />
      <NameForm name={p.name} university={p.university ?? ""} course={p.course ?? ""} />
    </div>
  );
}
