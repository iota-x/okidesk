"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Download, ExternalLink, FileText, Link2, Mail, MapPin, Moon } from "lucide-react";
import { Button, Checkbox, Field, IconTile, Input, Modal, Row, SectionLabel, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { createClient } from "@/lib/supabase/client";
import { bytes, dateLabel, timeLabel } from "@/lib/format";
import { SNOOZE_MINUTES, buildMailto, countdownLabel } from "@/lib/submissions";
import { markSubmitted } from "@/app/(app)/submit/actions";
import type { DestinationKind } from "@/lib/types";
import { CancelSubmissionButton } from "./cancel-button";
import { SubmissionReminders, snoozeKey } from "./reminders";
import { useNow } from "./use-now";

export type HandInFile = { id: string; name: string; kind: "file" | "link" | "note"; url: string | null; storage_path: string | null; size: number | null };
export type HandInDestination = { kind: DestinationKind; label: string; target: string | null; instructions: string | null };

export function HandInScreen({
  id,
  title,
  dueIso,
  tz,
  files,
  destination,
}: {
  id: string;
  title: string;
  dueIso: string | null;
  tz: string;
  files: HandInFile[];
  destination: HandInDestination | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const [checks, setChecks] = useState({ final: false, named: false, right: false });
  const [downloading, setDownloading] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [proof, setProof] = useState("");
  const [proofError, setProofError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const left = dueIso && now !== null ? new Date(dueIso).getTime() - now : null;
  const urgent = left !== null && left < 3600000;
  const d = destination;

  async function download(f: HandInFile) {
    if (f.kind === "link" && f.url) {
      window.open(f.url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!f.storage_path) {
      toast({ kind: "error", text: `${f.name} has no stored file. Re-attach it from the New submission step.` });
      return;
    }
    setDownloading(f.id);
    const { data, error } = await createClient().storage.from("okidesk").createSignedUrl(f.storage_path, 600, { download: f.name });
    setDownloading(null);
    if (error || !data) {
      toast({ kind: "error", text: `We couldn't prepare ${f.name}. Check your connection and try again.` });
      return;
    }
    const a = document.createElement("a");
    a.href = data.signedUrl;
    a.rel = "noopener";
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function openDestination() {
    if (!d?.target) return;
    if (d.kind === "email") {
      const body = `Hello,\n\nPlease find my ${title} attached.\n\nThank you`;
      window.location.href = buildMailto({ to: d.target, subject: title, body });
    } else {
      window.open(d.target, "_blank", "noopener,noreferrer");
    }
    setOpened(true);
  }

  function snooze() {
    try {
      localStorage.setItem(snoozeKey(id), String(Date.now() + SNOOZE_MINUTES * 60000));
    } catch {
      /* ignore */
    }
    const at = timeLabel(new Date(Date.now() + SNOOZE_MINUTES * 60000).toISOString(), tz);
    toast({ kind: "info", text: `OK. We'll remind you again at ${at}. Nothing was handed in.` });
    router.push("/submit");
  }

  async function submit() {
    setProofError(null);
    setSaving(true);
    const r = await markSubmitted(id, proof);
    setSaving(false);
    if ("error" in r) {
      setProofError(r.error);
      return;
    }
    setConfirmOpen(false);
    toast({ kind: "success", text: `Marked "${title}" as handed in.` });
    router.push("/submit/history");
  }

  return (
    <div className="max-w-[540px]">
      <SubmissionReminders />

      <div className={cx("flex items-center gap-4 rounded-[22px] border-[1.25px] p-5", urgent ? "border-danger/40 bg-danger-tint" : "border-line bg-tint")} data-testid="countdown">
        <IconTile icon={Clock} tone={urgent ? "danger" : "outline"} size={44} />
        <div>
          {dueIso ? (
            <>
              <p className="text-[22px] font-bold leading-[28px] text-ink">{left === null ? "…" : left < 0 ? countdownLabel(dueIso, now!) : `${countdownLabel(dueIso, now!)} left`}</p>
              <p className="text-[12px] text-muted">
                Deadline {dateLabel(dueIso, tz)}, {timeLabel(dueIso, tz)}
              </p>
            </>
          ) : (
            <p className="text-[14px] font-bold text-ink">No deadline set for this assignment</p>
          )}
        </div>
      </div>

      <section className="mt-6" aria-labelledby="h-check">
        <SectionLabel>
          <span id="h-check">1. Check your file</span>
        </SectionLabel>
        <div className="rounded-[22px] border-[1.25px] border-line bg-surface px-5 py-2">
          <Checkbox checked={checks.final} onChange={(v) => setChecks((c) => ({ ...c, final: v }))} label="This is the final version of my file" />
          <Checkbox checked={checks.named} onChange={(v) => setChecks((c) => ({ ...c, named: v }))} label="It's named the way the instructions ask" />
          <Checkbox checked={checks.right} onChange={(v) => setChecks((c) => ({ ...c, right: v }))} label={<span>It&apos;s for the right assignment: <span className="font-bold">{title}</span></span>} />
          {d?.instructions ? <p className="mb-3 ml-[34px] text-[12px] leading-[17px] text-muted">Destination instructions: {d.instructions}</p> : null}
        </div>
      </section>

      <section className="mt-6" aria-labelledby="h-files">
        <SectionLabel>
          <span id="h-files">2. Download your {files.length > 1 ? "files" : "file"}</span>
        </SectionLabel>
        <div className="flex flex-col gap-2">
          {files.length === 0 ? <p className="text-[13px] text-muted">No files are attached. Go back and attach one.</p> : null}
          {files.map((f) => (
            <Row
              key={f.id}
              icon={f.kind === "link" ? Link2 : FileText}
              title={f.name}
              meta={f.kind === "link" ? "Link: opens in a new tab" : bytes(f.size) || "File"}
              chevron={false}
              trailing={
                <Button size="sm" variant="outline" icon={f.kind === "link" ? ExternalLink : Download} loading={downloading === f.id} onClick={() => download(f)} aria-label={`${f.kind === "link" ? "Open" : "Download"} ${f.name}`}>
                  {f.kind === "link" ? "Open" : "Download"}
                </Button>
              }
            />
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">Download links work for 10 minutes. Press the button again for a fresh one.</p>
      </section>

      <section className="mt-6" aria-labelledby="h-dest">
        <SectionLabel>
          <span id="h-dest">3. Open {d ? d.label : "the destination"}</span>
        </SectionLabel>
        {!d ? (
          <p className="text-[13px] text-muted">No destination was chosen. Hand it in where your tutor asked, then come back and mark it.</p>
        ) : d.kind === "in_person" ? (
          <Row icon={MapPin} title={d.label} meta={d.instructions ?? "Print it and hand it in"} chevron={false} />
        ) : (
          <Row
            icon={d.kind === "email" ? Mail : ExternalLink}
            title={d.label}
            meta={d.kind === "email" ? `Email to ${d.target}. Attach the file you downloaded, then send it yourself.` : d.target}
            chevron={false}
            trailing={
              <Button size="sm" variant="secondary" icon={d.kind === "email" ? Mail : ExternalLink} onClick={openDestination}>
                {d.kind === "email" ? "Open email draft" : "Open destination"}
              </Button>
            }
          />
        )}
        {opened ? <p className="mt-2 text-[12px] text-muted">Opened. Hand it in there, then come back and press &quot;I&apos;ve submitted it&quot;.</p> : null}
      </section>

      <section className="mt-8" aria-labelledby="h-done">
        <SectionLabel>
          <span id="h-done">4. Tell us when it&apos;s done</span>
        </SectionLabel>
        <p className="mb-3 text-[13px] text-muted">Okidesk can&apos;t see your portal, so it only marks this as handed in when you say so.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => setConfirmOpen(true)}>
            I&apos;ve submitted it
          </Button>
          <Button variant="outline" icon={Moon} onClick={snooze}>
            Not yet: snooze {SNOOZE_MINUTES} min
          </Button>
          <CancelSubmissionButton id={id} title={title} variant="ghost" size="md" label="Cancel submission" redirectTo="/submit/history" />
        </div>
      </section>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Mark as handed in"
        footer={
          <>
            <Button variant="primary" size="lg" loading={saving} onClick={submit}>
              Mark as submitted
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setConfirmOpen(false)}>
              Go back
            </Button>
          </>
        }
      >
        <p className="mb-4 text-[13px] text-muted">Only do this once you have handed it in. Okidesk can&apos;t check for you.</p>
        <Field label="Confirmation link or receipt (optional)" htmlFor="proof" error={proofError} hint="Paste the link from the portal's receipt page if it gave you one.">
          <Input id="proof" type="url" inputMode="url" value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://" aria-invalid={proofError ? true : undefined} />
        </Field>
      </Modal>
    </div>
  );
}
