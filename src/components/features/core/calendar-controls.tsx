"use client";
import { useRouter } from "next/navigation";
import { Chip, Segmented } from "@/components/ui";

export type CalView = "month" | "agenda";
export type CalFilter = "all" | "class" | "deadline" | "exam";

/** Month / Agenda switch. Updates the URL only (no page transition). */
export function ViewSwitch({ view, month, day }: { view: CalView; month: string; day: string }) {
  const router = useRouter();
  return (
    <Segmented<CalView>
      label="Calendar view"
      value={view}
      options={[
        { value: "month", label: "Month" },
        { value: "agenda", label: "Agenda" },
      ]}
      onChange={(v) => router.push(v === "agenda" ? "/calendar?view=agenda" : `/calendar?month=${month}&day=${day}`)}
    />
  );
}

const FILTERS: { value: CalFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "class", label: "Classes" },
  { value: "deadline", label: "Deadlines" },
  { value: "exam", label: "Exams" },
];

export function FilterChips({ value }: { value: CalFilter }) {
  const router = useRouter();
  return (
    <div role="group" aria-label="Filter agenda" className="flex flex-wrap gap-2">
      {FILTERS.map((f) => (
        <Chip key={f.value} selected={value === f.value} onClick={() => router.replace(f.value === "all" ? "/calendar?view=agenda" : `/calendar?view=agenda&filter=${f.value}`)}>
          {f.label}
        </Chip>
      ))}
    </div>
  );
}
