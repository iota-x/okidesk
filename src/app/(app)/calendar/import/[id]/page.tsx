import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarSearch, Info } from "lucide-react";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { ReviewList } from "@/components/features/import/review-list";
import { requireUser } from "@/lib/supabase/server";
import { getModules } from "@/lib/data";
import type { Import } from "@/lib/types";
import type { ImportItem } from "@/lib/import/detect";

export const metadata: Metadata = { title: "Review detected dates · Okidesk" };

const VIA = {
  busy: "The AI service was busy, so we used the built-in date finder instead. Check each item.",
  off: "AI isn't set up here, so we used the built-in date finder. Check each item.",
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReviewPage(props: PageProps<"/calendar/import/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase } = await requireUser();
  const { data } = await supabase.from("oki_imports").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const imp = data as Import;
  const modules = await getModules();
  const via = typeof sp.via === "string" && sp.via in VIA ? (sp.via as keyof typeof VIA) : null;

  if (imp.status !== "review") {
    return (
      <>
        <PageHeader title="Review detected dates" back={{ href: "/calendar/import", label: "Import" }} />
        <EmptyState
          icon={CalendarSearch}
          title={imp.status === "done" ? "These dates are already in your calendar" : "This import was discarded"}
          body={imp.status === "done" ? "You added them from this screen. Open the calendar to see or change them." : "Nothing from it was added. Start a new import if you want to try again."}
          action={
            <div className="flex gap-3">
              <ButtonLink href={imp.status === "done" ? "/calendar" : "/calendar/import"} variant="primary">
                {imp.status === "done" ? "Open calendar" : "Start a new import"}
              </ButtonLink>
            </div>
          }
          className="max-w-[728px]"
        />
      </>
    );
  }

  const items = (imp.detected ?? []) as ImportItem[];
  return (
    <>
      <PageHeader
        title="Review detected dates"
        back={{ href: "/calendar/import", label: "Import" }}
        subtitle={`We found ${items.length} item${items.length === 1 ? "" : "s"} in ${imp.source_name}. Check each one before adding. Nothing is saved to your calendar until you add them.`}
      />
      {via ? (
        <p className="mb-4 flex max-w-[728px] items-start gap-2 rounded-[18px] border-[1.25px] border-line bg-tint-2 px-4 py-3 text-[13px] text-ink">
          <Info className="mt-px size-4 shrink-0 text-accent-ink" aria-hidden /> {VIA[via]}
        </p>
      ) : null}
      <ReviewList importId={imp.id} initial={items} modules={modules.map((m) => m.name)} />
    </>
  );
}
