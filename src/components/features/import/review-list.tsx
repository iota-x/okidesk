"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button, Checkbox, Field, FloatingActions, Input, Row, SectionLabel, Select, StatusPill, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import type { ImportItem } from "@/lib/import/detect";
import { confirmImport, discardImport, undoImport } from "@/app/(app)/calendar/import/[id]/actions";
import { InlineError } from "./inline-error";

const KIND_LABEL: Record<ImportItem["kind"], string> = { deadline: "Deadline", class: "Class", exam: "Exam", event: "Event" };

function fmtDate(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const sameYear = d.getUTCFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }).format(d);
}
function fmtTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
}

export function ReviewList({ importId, initial, modules }: { importId: string; initial: ImportItem[]; modules: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<"add" | "discard" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const picked = items.filter((i) => i.accepted).length;

  const patch = (id: string, p: Partial<ImportItem>) => setItems((s) => s.map((i) => (i.id === id ? { ...i, ...p } : i)));

  async function add() {
    setError(null);
    setBusy("add");
    try {
      const r = await confirmImport(importId, items);
      if ("error" in r) {
        setError(r.error);
        setBusy(null);
        return;
      }
      toast({
        kind: "success",
        text: `Added ${r.count} to your calendar`,
        action: {
          label: "Undo",
          onClick: async () => {
            const u = await undoImport(importId, r.eventIds, r.deadlineIds);
            if ("error" in u) toast({ kind: "error", text: u.error });
            else {
              toast({ kind: "info", text: "Undone. The dates are back in review.", action: { label: "Review", onClick: () => router.push(`/calendar/import/${importId}`) } });
              router.refresh();
            }
          },
        },
      });
      router.push("/calendar");
    } catch {
      setError("Something went wrong on our side. Nothing was added. Check your connection and try again.");
      setBusy(null);
    }
  }

  async function discard() {
    setBusy("discard");
    const r = await discardImport(importId);
    if ("error" in r) {
      setError(r.error);
      setBusy(null);
      return;
    }
    toast({ kind: "info", text: "Import discarded. Nothing was added." });
    router.push("/calendar/import");
  }

  return (
    <div className="max-w-[728px]">
      <SectionLabel
        action={
          <button type="button" className="min-h-[44px] rounded-full px-3 text-[12px] font-bold text-accent-ink hover:bg-tint-2" onClick={() => setItems((s) => s.map((i) => ({ ...i, accepted: picked !== s.length })))}>
            {picked === items.length ? "Select none" : "Select all"}
          </button>
        }
      >
        {items.length} found
      </SectionLabel>
      <ul className="flex flex-col gap-2">
        {items.map((it) => {
          const expanded = open === it.id;
          const meta = [fmtDate(it.date) + (it.time ? ` at ${fmtTime(it.time)}` : ""), KIND_LABEL[it.kind], it.repeat === "weekly" ? "Weekly" : null, it.module].filter(Boolean).join(" · ");
          return (
            <li key={it.id} className="flex flex-col gap-2">
              <Row
                title={it.title}
                meta={meta}
                tone={it.accepted ? "default" : "default"}
                className={cx(!it.accepted && "opacity-60")}
                leading={<Checkbox checked={it.accepted} onChange={(v) => patch(it.id, { accepted: v })} label={<span className="sr-only">Add {it.title}</span>} />}
                badge={it.confidence < 0.7 ? <StatusPill tone="warn">Check this</StatusPill> : null}
                trailing={
                  <Button size="sm" variant="secondary" icon={Pencil} aria-expanded={expanded} aria-controls={`edit-${it.id}`} onClick={() => setOpen(expanded ? null : it.id)}>
                    {expanded ? "Done" : "Edit"}
                  </Button>
                }
              />
              {it.snippet ? <p className="-mt-0.5 truncate pl-[60px] pr-4 text-[12px] text-muted">From: &ldquo;{it.snippet}&rdquo;</p> : null}
              {expanded ? (
                <div id={`edit-${it.id}`} className="grid grid-cols-2 gap-4 rounded-[22px] border-[1.25px] border-line bg-surface p-5">
                  <Field label="Title" htmlFor={`t-${it.id}`} className="col-span-2">
                    <Input id={`t-${it.id}`} value={it.title} onChange={(e) => patch(it.id, { title: e.target.value })} maxLength={200} />
                  </Field>
                  <Field label="Date" htmlFor={`d-${it.id}`}>
                    <Input id={`d-${it.id}`} type="date" value={it.date} onChange={(e) => patch(it.id, { date: e.target.value })} />
                  </Field>
                  <Field label={it.kind === "deadline" ? "Due time" : "Start time"} htmlFor={`tm-${it.id}`} hint={it.time ? undefined : it.kind === "deadline" ? "Empty means 11:59 PM." : "Empty means all day."}>
                    <Input id={`tm-${it.id}`} type="time" value={it.time ?? ""} onChange={(e) => patch(it.id, { time: e.target.value || null, end_time: e.target.value ? it.end_time : null })} />
                  </Field>
                  <Field label="Type" htmlFor={`k-${it.id}`}>
                    <Select id={`k-${it.id}`} value={it.kind} onChange={(e) => patch(it.id, { kind: e.target.value as ImportItem["kind"], repeat: e.target.value === "deadline" ? undefined : it.repeat })}>
                      {(Object.keys(KIND_LABEL) as ImportItem["kind"][]).map((k) => (
                        <option key={k} value={k}>
                          {KIND_LABEL[k]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Course" htmlFor={`m-${it.id}`}>
                    <Select id={`m-${it.id}`} value={it.module ?? ""} onChange={(e) => patch(it.id, { module: e.target.value || null })}>
                      <option value="">No course</option>
                      {modules.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {it.kind !== "deadline" ? (
                    <>
                      <Field label="End time (optional)" htmlFor={`e-${it.id}`}>
                        <Input id={`e-${it.id}`} type="time" value={it.end_time ?? ""} disabled={!it.time} onChange={(e) => patch(it.id, { end_time: e.target.value || null })} />
                      </Field>
                      <div className="flex items-end">
                        <Checkbox checked={it.repeat === "weekly"} onChange={(v) => patch(it.id, { repeat: v ? "weekly" : undefined })} label="Repeats every week" />
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {error ? (
        <div className="mt-4">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}
      <FloatingActions>
        <Button variant="secondary" onClick={discard} loading={busy === "discard"} disabled={busy !== null} className="min-w-[164px]">
          Discard
        </Button>
        <Button variant="primary" onClick={add} loading={busy === "add"} disabled={busy !== null || picked === 0} className="min-w-[164px]">
          {picked ? `Add ${picked} to calendar` : "Nothing selected"}
        </Button>
      </FloatingActions>
    </div>
  );
}
