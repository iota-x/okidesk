"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, FolderOpen, Globe, Mail, Plus } from "lucide-react";
import { Button, Chip, ErrorState, Field, FloatingActions, Input, Row, SectionLabel, Segmented, Textarea } from "@/components/ui";
import { DESTINATION_KINDS, destinationKindLabel, validateDestination } from "@/lib/submissions";
import { saveDestination } from "@/app/(app)/submit/actions";
import type { Destination, DestinationKind } from "@/lib/types";
import { SubmissionReminders } from "./reminders";

const destinationIcon = (k: DestinationKind) => ({ portal: Globe, drive: FolderOpen, email: Mail, in_person: Building2 })[k];

export function DestinationForm({
  submissionId,
  moduleId,
  moduleName,
  tutor,
  saved,
  currentId,
  nextHref,
}: {
  submissionId: string;
  moduleId: string | null;
  moduleName: string | null;
  tutor: { name: string; email: string } | null;
  saved: Destination[];
  currentId: string | null;
  nextHref: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(currentId ?? (saved.length === 1 ? saved[0].id : null));
  const [adding, setAdding] = useState(saved.length === 0);
  const [kind, setKind] = useState<DestinationKind>("portal");
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [instructions, setInstructions] = useState("");
  const [errors, setErrors] = useState<{ label?: string; target?: string; instructions?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const kindMeta = DESTINATION_KINDS.find((k) => k.value === kind)!;
  const targetLabel = kind === "email" ? "Tutor email" : kind === "drive" ? "Folder link" : "Hand-in page link";
  const targetPlaceholder = kind === "email" ? "name@university.edu" : kind === "drive" ? "https://drive.google.com/drive/folders/..." : "https://moodle.university.edu/...";

  async function next() {
    setFormError(null);
    setSaving(true);
    let payload: Parameters<typeof saveDestination>[1];
    if (adding) {
      const bad = validateDestination({ kind, label, target, instructions });
      if (bad) {
        setErrors({ [bad.field]: bad.message });
        setSaving(false);
        return;
      }
      setErrors({});
      payload = { create: { kind, label, target: kind === "in_person" ? null : target, instructions, moduleId } };
    } else if (selected) {
      payload = { destinationId: selected };
    } else {
      setFormError("Pick a saved destination, or add a new one.");
      setSaving(false);
      return;
    }
    const r = await saveDestination(submissionId, payload);
    if ("error" in r) {
      setFormError(r.error);
      setSaving(false);
      return;
    }
    router.push(r.status === "scheduled" ? `/submit/${submissionId}/review` : nextHref);
  }

  return (
    <div className="max-w-[540px]">
      <SubmissionReminders />
      <div className="flex flex-col gap-5">
        {saved.length > 0 ? (
          <div>
            <SectionLabel>{moduleName ? `Saved for ${moduleName}` : "Saved destinations"}</SectionLabel>
            <div className="flex flex-col gap-2">
              {saved.map((d) => (
                <Row
                  key={d.id}
                  icon={destinationIcon(d.kind)}
                  title={d.label}
                  meta={`${destinationKindLabel(d.kind)}${d.target ? ` · ${d.target}` : ""}`}
                  tone={!adding && selected === d.id ? "selected" : "default"}
                  chevron={false}
                  ariaLabel={`Use ${d.label}`}
                  onClick={() => {
                    setSelected(d.id);
                    setAdding(false);
                  }}
                  trailing={!adding && selected === d.id ? <span className="text-[11px] font-bold text-accent-ink">Selected</span> : null}
                />
              ))}
              {!adding ? <Row icon={Plus} title="Add a new destination" meta="A different portal, folder, email or room" onClick={() => setAdding(true)} /> : null}
            </div>
          </div>
        ) : null}

        {adding ? (
          <div className="flex flex-col gap-4">
            <SectionLabel>New destination</SectionLabel>
            <Segmented
              label="Destination type"
              value={kind}
              onChange={(k) => {
                setKind(k);
                setErrors({});
              }}
              options={DESTINATION_KINDS.map((k) => ({ value: k.value, label: k.label }))}
            />
            <p className="-mt-1 text-[12px] text-muted">{kindMeta.hint}.</p>
            <Field label="Name" htmlFor="d-label" error={errors.label} hint="So you can pick it again next time.">
              <Input id="d-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === "email" ? "Arjun Rao (UX Studio)" : "UX Studio Moodle"} aria-invalid={errors.label ? true : undefined} />
            </Field>
            {kind !== "in_person" ? (
              <>
                <Field label={targetLabel} htmlFor="d-target" error={errors.target}>
                  <Input
                    id="d-target"
                    type={kind === "email" ? "email" : "url"}
                    inputMode={kind === "email" ? "email" : "url"}
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder={targetPlaceholder}
                    aria-invalid={errors.target ? true : undefined}
                  />
                </Field>
                {kind === "email" && tutor ? (
                  <div className="-mt-2 flex gap-2">
                    <Chip
                      selected={target === tutor.email}
                      onClick={() => {
                        setTarget(tutor.email);
                        if (!label) setLabel(`${tutor.name} (email)`);
                      }}
                    >
                      {tutor.name}
                    </Chip>
                  </div>
                ) : null}
              </>
            ) : null}
            <Field
              label={kind === "in_person" ? "Where and how" : "Instructions (optional)"}
              htmlFor="d-instr"
              error={errors.instructions}
              hint={kind === "in_person" ? "Room, who to give it to, and anything to print." : "For example: PDF named Surname_Essay.pdf. We show this on the hand-in screen."}
            >
              <Textarea id="d-instr" value={instructions} onChange={(e) => setInstructions(e.target.value)} className="min-h-[88px]" placeholder={kind === "in_person" ? "Room B-204, give it to the course office. Print single-sided." : "Upload as PDF named Surname_Essay.pdf"} aria-invalid={errors.instructions ? true : undefined} />
            </Field>
            {saved.length > 0 ? (
              <div>
                <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
                  Use a saved destination instead
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {formError ? <ErrorState title="Couldn't save the destination" problem={formError} fix="Fix this, then press Next again." /> : null}
      </div>
      <FloatingActions>
        <Button variant="primary" loading={saving} onClick={next} className="min-w-[96px]">
          Next
        </Button>
      </FloatingActions>
    </div>
  );
}
