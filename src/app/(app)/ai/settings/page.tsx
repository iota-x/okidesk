import type { Metadata } from "next";
import { SettingsForm } from "@/components/features/ai/settings-form";
import { PageHeader } from "@/components/ui";
import { normalizeSettings } from "@/lib/ai/settings";
import { getProfile } from "@/lib/data";

export const metadata: Metadata = { title: "AI settings · Okidesk" };

export default async function AiSettingsPage() {
  const profile = await getProfile();
  return (
    <div className="max-w-[1104px] pb-24">
      <PageHeader title="AI settings" back={{ href: "/ai", label: "AI Chat" }} />
      <SettingsForm initial={normalizeSettings(profile.ai_settings)} />
    </div>
  );
}
