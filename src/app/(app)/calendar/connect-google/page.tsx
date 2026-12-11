import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ConnectGoogle, type ConnView } from "@/components/features/import/connect-google";
import { requireUser } from "@/lib/supabase/server";
import { getTz } from "@/lib/server-tz";
import { dateLabel, timeLabel } from "@/lib/format";
import type { Connection } from "@/lib/types";

export const metadata: Metadata = { title: "Connect Google Calendar · Okidesk" };

export default async function ConnectGooglePage() {
  const { supabase } = await requireUser();
  const tz = await getTz();
  const { data } = await supabase.from("oki_connections").select("*").eq("provider", "google_calendar").order("created_at");
  const { count } = await supabase.from("oki_events").select("id", { count: "exact", head: true }).eq("source", "google");
  const conns: ConnView[] = ((data ?? []) as Connection[]).map((c) => ({
    id: c.id,
    label: c.label || "Google Calendar",
    status: c.status,
    synced: c.last_synced_at ? `${dateLabel(c.last_synced_at, tz)} at ${timeLabel(c.last_synced_at, tz)}` : null,
  }));
  return (
    <>
      <PageHeader title="Connect Google Calendar" back={{ href: "/calendar/import", label: "Import" }} subtitle="Copy your calendar's private link from Google Calendar. We only read events, we never change them." />
      <ConnectGoogle connections={conns} eventCount={count ?? 0} />
    </>
  );
}
