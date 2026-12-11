"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Chip, Field, Input, Select, Textarea, Toggle, FloatingActions } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { saveEvent } from "@/app/(app)/calendar/actions";
import { useRun } from "./use-run";

export type EventType = "deadline" | "exam" | "class" | "event";
export type EventDefaults = {
  type: EventType;
  title: string;
  module_id: string;
  date: string;
  start: string;
  /** default due time when the type is Deadline */
  due: string;
  end: string;
  repeat: boolean;
  repeat_until: string;
  location: string;
  notes: string;
};

const TYPES: { value: EventType; label: string }[] = [
  { value: "deadline", label: "Deadline" },
  { value: "exam", label: "Exam" },
  { value: "class", label: "Class" },
  { value: "event", label: "Event" },
];

export function EventForm({ id, modules, defaults, backHref }: { id?: string; modules: { id: string; name: string }[]; defaults: EventDefaults; backHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, error } = useRun();
  const [type, setType] = useState<EventType>(defaults.type);
  const [repeat, setRepeat] = useState(defaults.repeat);
  const errRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errRef.current?.scrollIntoView({ block: "center", behavior: "auto" });
  }, [error]);
  const isDeadline = type === "deadline";
  const types = id ? TYPES.filter((t) => t.value !== "deadline") : TYPES;

  return (
    <form
      className="flex max-w-[540px] flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("type", type);
        fd.set("repeat", repeat && !isDeadline ? "weekly" : "none");
        run(
          () => saveEvent(id ?? null, fd),
          (r) => {
            toast({ kind: "success", text: id ? "Event updated" : isDeadline ? "Deadline added" : "Event added" });
            router.push((r as { href?: string }).href ?? backHref);
          },
        );
      }}
    >
      <Field label="Title" htmlFor="e-title">
        <Input id="e-title" name="title" defaultValue={defaults.title} placeholder="Event title" autoFocus aria-invalid={error?.toLowerCase().includes("title") ? true : undefined} />
      </Field>
      <Field label="Course" htmlFor="e-module">
        <Select id="e-module" name="module_id" defaultValue={defaults.module_id}>
          <option value="">No course</option>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <p className="section-label mb-[10px]">Type</p>
        <div role="radiogroup" aria-label="Type" className="flex flex-wrap gap-2">
          {types.map((t) => (
            <Chip key={t.value} selected={type === t.value} onClick={() => setType(t.value)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>
      <Field label="Date" htmlFor="e-date">
        <Input id="e-date" name="date" type="date" defaultValue={defaults.date} aria-invalid={error?.toLowerCase().includes("date") && !error.toLowerCase().includes("until") ? true : undefined} />
      </Field>
      {isDeadline ? (
        <Field label="Due time" htmlFor="e-start">
          <Input id="e-start" name="start" type="time" defaultValue={defaults.due} />
        </Field>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Starts" htmlFor="e-start">
            <Input id="e-start" name="start" type="time" defaultValue={defaults.start} />
          </Field>
          <Field label="Ends (optional)" htmlFor="e-end">
            <Input id="e-end" name="end" type="time" defaultValue={defaults.end} />
          </Field>
        </div>
      )}
      {!isDeadline ? (
        <>
          <div className="flex min-h-[52px] items-center justify-between gap-4 rounded-full border-[1.25px] border-line bg-surface px-5">
            <span id="repeat-label" className="text-[13px] font-bold text-ink">
              Repeats every week
            </span>
            <Toggle checked={repeat} onChange={setRepeat} label="Repeats every week" />
          </div>
          {repeat ? (
            <Field label="Repeat until (optional)" htmlFor="e-until" hint="Leave empty to repeat with no end date.">
              <Input id="e-until" name="repeat_until" type="date" defaultValue={defaults.repeat_until} />
            </Field>
          ) : null}
          <Field label="Location (optional)" htmlFor="e-location">
            <Input id="e-location" name="location" defaultValue={defaults.location} placeholder="Studio 3" />
          </Field>
        </>
      ) : null}
      <Field label="Notes (optional)" htmlFor="e-notes">
        <Textarea id="e-notes" name="notes" rows={3} defaultValue={defaults.notes} className="rounded-[18px]!" />
      </Field>
      {error ? (
        <p ref={errRef} role="alert" className="rounded-[18px] border-[1.25px] border-danger/40 bg-danger-tint px-4 py-3 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      <FloatingActions>
        <Button variant="secondary" onClick={() => router.push(backHref)}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" loading={pending}>
          {id ? "Save changes" : isDeadline ? "Save deadline" : "Save event"}
        </Button>
      </FloatingActions>
    </form>
  );
}
