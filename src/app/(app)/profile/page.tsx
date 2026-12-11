import type { Metadata } from "next";
import { Pencil } from "lucide-react";
import { Button, ButtonLink, PageHeader, SectionLabel } from "@/components/ui";
import { IconRow } from "@/components/features/account/icon-ui";
import { ProfileGlyph } from "@/components/app/profile-icon";
import { getProfile } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { isGuest } from "@/components/features/account/guest";
import { signOut } from "@/app/(auth)/actions";
import Link from "next/link";

export const metadata: Metadata = { title: "Profile" };

const PROVIDER: Record<string, string> = { google_calendar: "Google Calendar", ics: "Calendar link", drive: "Google Drive", email: "Email", moodle: "Moodle", canvas: "Canvas", other: "Other" };

export default async function ProfilePage() {
  const profile = await getProfile();
  const { supabase, user } = await requireUser();
  const guest = isGuest(user);
  const { data: conns } = await supabase.from("oki_connections").select("provider,label,status").neq("status", "disconnected");
  const connMeta = conns?.length ? [...new Set(conns.map((c) => PROVIDER[c.provider] ?? c.provider))].join(" · ") : "None connected";
  const study = [profile.university, profile.course].filter(Boolean).join(" · ");

  return (
    <div className="max-w-[1104px]">
      <PageHeader title="Profile" back={{ href: "/home", label: "Home" }} />

      <div className="mb-10 flex items-start gap-6">
        <div className="relative shrink-0">
          <span className="inline-flex size-[88px] items-center justify-center rounded-[22px] border-[1.25px] border-line bg-tint text-accent-ink">
            <ProfileGlyph name={profile.icon} className="size-10" />
          </span>
          <Link href="/profile/icon" aria-label="Change icon" className="absolute -bottom-1 -right-1 inline-flex size-7 items-center justify-center rounded-full border-2 border-bg bg-accent text-ink hover:brightness-95">
            <Pencil className="size-3.5" strokeWidth={2.25} aria-hidden />
          </Link>
        </div>
        <div className="min-w-0 pt-1">
          <div className="flex items-center gap-3">
            <h2 className="truncate text-[22px] font-bold leading-[28px] text-ink">{profile.name || "Add your name"}</h2>
            <Link href="/profile/name" aria-label="Edit name" className="inline-flex size-8 items-center justify-center rounded-full border border-accent-line bg-tint text-accent-ink hover:bg-tint-2">
              <Pencil className="size-3.5" strokeWidth={2.25} aria-hidden />
            </Link>
          </div>
          <p className="mt-1 text-[13px] text-muted">{guest ? "Guest account" : user.email}</p>
          {study ? <p className="mt-0.5 text-[13px] text-muted">{study}</p> : null}
          <ButtonLink href="/profile/icon" variant="secondary" size="sm" className="mt-3">
            Change icon
          </ButtonLink>
        </div>
      </div>

      {guest ? (
        <div className="mb-6 max-w-[540px]">
          <IconRow title="Keep your sample term" meta="Add an email and password so you don't lose it" icon="UserCheck" tone="accent" href="/profile/email" />
        </div>
      ) : null}

      <div className="grid max-w-[1104px] grid-cols-2 gap-6">
        <section aria-labelledby="acc">
          <SectionLabel>
            <span id="acc">Account</span>
          </SectionLabel>
          <div className="flex flex-col gap-2">
            <IconRow title="Login email" meta={guest ? "Guest account, add an email" : user.email} icon="Mail" href="/profile/email" />
            <IconRow title="Phone number" meta={profile.phone ?? "Add a number"} icon="Phone" href="/profile/phone" />
            <IconRow title="University and course" meta={study || "Add your university and course"} icon="GraduationCap" href="/profile/name" />
            <IconRow title="Connected accounts" meta={connMeta} icon="Link2" href="/settings/connections" />
          </div>
        </section>
        <section aria-labelledby="sup">
          <SectionLabel>
            <span id="sup">Support</span>
          </SectionLabel>
          <div className="flex flex-col gap-2">
            <IconRow title="Help" meta="FAQs and contact" icon="HelpCircle" href="/help" />
            <IconRow title="About" meta="Version, terms, privacy" icon="Info" href="/about" />
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <form action={signOut}>
              <Button type="submit" size="lg">
                Log out
              </Button>
            </form>
            <ButtonLink href="/settings/delete" variant="secondary" className="w-full">
              Delete account
            </ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}
