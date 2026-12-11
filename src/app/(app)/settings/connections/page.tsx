import type { Metadata } from "next";
import { ButtonLink, FloatingActions, PageHeader } from "@/components/ui";
import { IconRow, NamedEmpty } from "@/components/features/account/icon-ui";
import { requireUser } from "@/lib/supabase/server";
import { relative } from "@/lib/format";
import { ConnectionRow, type ConnectionView } from "@/components/features/account/connection-row";

export const metadata: Metadata = { title: "Connected accounts" };

const NAME: Record<string, string> = { google_calendar: "Google Calendar", ics: "Calendar link", drive: "Google Drive", email: "Email", moodle: "Moodle", canvas: "Canvas", other: "Connection" };

export default async function ConnectionsPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_connections").select("*").neq("status", "disconnected").order("created_at");
  const now = new Date();
  const items: ConnectionView[] = (data ?? []).map((c) => {
    const synced = c.last_synced_at ? `Last synced ${relative(c.last_synced_at, now)}` : "Not synced yet";
    return {
      id: c.id,
      provider: c.provider,
      title: c.label || NAME[c.provider] || "Connection",
      meta: c.status === "error" ? `Couldn't read this link · ${synced}` : `Connected via calendar link · ${synced}`,
      status: c.status,
      canSync: c.provider === "google_calendar" || c.provider === "ics",
    };
  });

  return (
    <div className="max-w-[728px]">
      <PageHeader title="Connected accounts" subtitle="Manage the services Okidesk can read." back={{ href: "/profile", label: "Profile" }} />
      <div className="flex flex-col gap-2">
        {items.length === 0 ? (
          <NamedEmpty icon="Link2" title="Nothing connected yet" body="Connect a calendar link and Okidesk keeps your classes and deadlines up to date." />
        ) : (
          items.map((c) => <ConnectionRow key={c.id} c={c} />)
        )}
        <IconRow title="Add a connection" meta="Calendars and apps your college uses" icon="Plus" href="/settings/connections/new" tone="accent" />
      </div>
      <FloatingActions>
        <ButtonLink href="/profile" variant="primary" className="min-w-[164px]">
          Done
        </ButtonLink>
      </FloatingActions>
    </div>
  );
}
