"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CalendarDays, Info, Lock, Send, History, Trash2, Users, FolderOpen, Eraser } from "lucide-react";
import { useToast } from "@/components/app/toast";
import { Button, FloatingActions, IconTile, Modal, Row, SectionLabel, Segmented, Toggle } from "@/components/ui";
import type { AiPrefs } from "@/lib/ai/settings";
import { clearChatHistory, deleteAiData, saveAiSettings } from "@/app/(app)/ai/actions";

function ToggleRow({ icon, title, meta, checked, onChange }: { icon: typeof Lock; title: string; meta: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <Row icon={icon} title={title} meta={meta} trailing={<Toggle checked={checked} onChange={onChange} label={title} />} />;
}

type Confirm = "clear" | "delete" | null;

/** Figma 22. Calendar, submissions, resources and journals decide what the assistant can read. */
export function SettingsForm({ initial }: { initial: AiPrefs }) {
  const router = useRouter();
  const show = useToast();
  const [saved, setSaved] = useState<AiPrefs>(initial);
  const [s, setS] = useState<AiPrefs>(initial);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const set = <K extends keyof AiPrefs>(k: K, v: AiPrefs[K]) => setS((cur) => ({ ...cur, [k]: v }));

  async function save() {
    setSaving(true);
    const r = await saveAiSettings(s);
    setSaving(false);
    if (!r.ok) return show({ kind: "error", text: r.error });
    setSaved(s);
    show({ kind: "success", text: "AI settings saved." });
    router.refresh();
  }
  async function run() {
    setBusy(true);
    if (confirm === "clear") {
      const r = await clearChatHistory();
      setBusy(false);
      if (!r.ok) return show({ kind: "error", text: r.error });
      show({ kind: "success", text: r.deleted ? `Removed ${r.deleted} ${r.deleted === 1 ? "chat" : "chats"}.` : "There were no chats to remove." });
    } else {
      const r = await deleteAiData();
      setBusy(false);
      if (!r.ok) return show({ kind: "error", text: r.error });
      show({ kind: "success", text: `Deleted ${r.chats} ${r.chats === 1 ? "chat" : "chats"} and cleared AI plans on ${r.briefs} ${r.briefs === 1 ? "brief" : "briefs"}.` });
    }
    setConfirm(null);
    router.refresh();
  }

  return (
    <>
      <div className="grid max-w-[1104px] grid-cols-2 items-start gap-6">
        <section aria-label="What the AI can read">
          <SectionLabel>What the AI can read</SectionLabel>
          <div className="flex flex-col gap-2">
            <ToggleRow icon={CalendarDays} title="Calendar" meta="Deadlines and events" checked={s.use_calendar} onChange={(v) => set("use_calendar", v)} />
            <ToggleRow icon={Send} title="Submissions" meta="Sent and scheduled files" checked={s.use_submissions} onChange={(v) => set("use_submissions", v)} />
            <ToggleRow icon={FolderOpen} title="Resources" meta="Saved files and links" checked={s.use_files} onChange={(v) => set("use_files", v)} />
            <ToggleRow icon={Users} title="Shared journals" meta="Entries shared with you" checked={s.use_shared_journals} onChange={(v) => set("use_shared_journals", v)} />
            <ToggleRow icon={Lock} title="Private journals" meta="Off unless you turn it on" checked={s.use_private_journals} onChange={(v) => set("use_private_journals", v)} />
          </div>

          <SectionLabel className="mt-8">Answer style</SectionLabel>
          <div className="flex flex-col gap-3">
            <Segmented label="Tone" value={s.tone} onChange={(v) => set("tone", v)} options={[{ value: "friendly", label: "Friendly" }, { value: "direct", label: "Direct" }, { value: "coach", label: "Coach" }]} />
            <Segmented label="Answer length" value={s.length} onChange={(v) => set("length", v)} options={[{ value: "short", label: "Short answers" }, { value: "detailed", label: "Detailed answers" }]} />
          </div>
        </section>

        <section aria-label="Privacy">
          <SectionLabel>Privacy</SectionLabel>
          <div className="flex flex-col gap-2">
            <ToggleRow icon={History} title="Save chat history" meta={s.save_history ? "Keep chats so you can come back to them" : "New chats are not stored"} checked={s.save_history} onChange={(v) => set("save_history", v)} />
            <InfoRow title="Improve AI with my chats">
              Okidesk never uses your chats to train AI. Google&apos;s free Gemini tier may review prompts to improve its service, so don&apos;t paste anything sensitive.
            </InfoRow>
            <Row icon={Eraser} title="Clear AI chat history" meta="Remove all past chats" onClick={() => setConfirm("clear")} />
            <Row icon={Trash2} tone="danger" title="Delete my AI data" meta="Erase chats and AI summaries and plans" onClick={() => setConfirm("delete")} />
          </div>
          <p className="mt-3 text-[13px] leading-[18px] text-muted">Private journals stay private. The AI never reads them unless you switch this on.</p>
        </section>
      </div>

      <FloatingActions>
        <Button variant="primary" onClick={save} loading={saving} disabled={!dirty}>
          Save
        </Button>
      </FloatingActions>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "delete" ? "Delete all your AI data?" : "Clear all AI chats?"}
        footer={
          <>
            <Button variant="danger" onClick={run} loading={busy}>
              {confirm === "delete" ? "Delete AI data" : "Clear history"}
            </Button>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p className="text-[14px] leading-[21px] text-muted">
          {confirm === "delete"
            ? "This removes every chat and message with the assistant, and clears the AI summary and plan saved on your briefs. The briefs themselves, your deadlines, files and journals stay. This cannot be undone."
            : "This removes every chat and message with the assistant. Your deadlines, files and journals are not touched. This cannot be undone."}
        </p>
      </Modal>
    </>
  );
}

/** A row that explains something and has nothing to switch. */
function InfoRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-[14px] rounded-[30px] border-[1.25px] border-line bg-tint-2 py-[14px] pl-[11px] pr-5">
      <IconTile icon={Info} tone="tint" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold leading-[18px] text-ink">{title}</p>
        <p className="mt-[3px] text-[12px] font-medium leading-[17px] text-muted">{children}</p>
      </div>
    </div>
  );
}
