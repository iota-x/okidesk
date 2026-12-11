import type { Metadata } from "next";
import { PageHeader, SectionLabel } from "@/components/ui";
import { IconRow } from "@/components/features/account/icon-ui";
import { getProfile } from "@/lib/data";
import { AppearanceSection, NotificationsSection } from "@/components/features/account/settings-panels";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const profile = await getProfile();
  return (
    <div className="max-w-[1104px]">
      <PageHeader title="Settings" back={{ href: "/home", label: "Home" }} />
      <div className="grid grid-cols-2 gap-6">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="appearance">
            <SectionLabel>
              <span id="appearance">Appearance</span>
            </SectionLabel>
            <AppearanceSection />
          </section>
          <section aria-labelledby="connect">
            <SectionLabel>
              <span id="connect">Connections and AI</span>
            </SectionLabel>
            <div className="flex flex-col gap-2">
              <IconRow title="Connected accounts" meta="Calendars Okidesk can read" icon="Link2" href="/settings/connections" />
              <IconRow title="AI settings" meta="Tone, length and what the AI can use" icon="Sparkles" href="/ai/settings" />
            </div>
          </section>
        </div>
        <div className="flex flex-col gap-8">
          <section aria-labelledby="notifs">
            <SectionLabel>
              <span id="notifs">Notifications</span>
            </SectionLabel>
            <NotificationsSection notify={profile.notify} />
          </section>
          <section aria-labelledby="support">
            <SectionLabel>
              <span id="support">Support</span>
            </SectionLabel>
            <div className="flex flex-col gap-2">
              <IconRow title="Help" meta="FAQs and how things work" icon="HelpCircle" href="/help" />
              <IconRow title="About" meta="Version and credits" icon="Info" href="/about" />
              <IconRow title="Contact and terms" meta="Terms, privacy and how to reach us" icon="FileText" href="/terms" />
            </div>
          </section>
          <section aria-labelledby="danger">
            <SectionLabel>
              <span id="danger">Account</span>
            </SectionLabel>
            <IconRow title="Delete account" meta="Permanently remove your account and data" icon="Trash2" href="/settings/delete" tone="danger" />
          </section>
        </div>
      </div>
    </div>
  );
}
