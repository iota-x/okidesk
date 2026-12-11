"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpen, FileText, HeartHandshake, Lock, MessageSquare, Ruler, Trash2 } from "lucide-react";
import { useToast } from "@/components/app/toast";
import { Button, FloatingActions, Modal, Row, SectionLabel, Segmented, Toggle } from "@/components/ui";
import type { AiSettings } from "@/lib/types";
import { clearChatHistory, saveAiSettings } from "@/app/(app)/ai/actions";

function ToggleRow({ icon, title, meta, checked, onChange }: { icon: typeof Lock; title: string; meta: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <Row icon={icon} title={title} meta={meta} trailing={<Toggle checked={checked} onChange={onChange} label={title} />} />;
}

/** Figma 22. The design lists calendar/submissions toggles; the stored settings are tone, length, files, journals, companion. */
export function SettingsForm({ initial }: { initial: AiSettings }) {
  const router = useRouter();
  const show = useToast();
  const [s, setS] = useState<AiSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const set = <K extends keyof AiSettings>(k: K, v: AiSettings[K]) => setS((cur) => ({ ...cur, [k]: v }));

  async function save() {
    setSaving(true);
    const r = await saveAiSettings(s);
    setSaving(false);
    if (!r.ok) return show({ kind: "error", text: r.error });
    show({ kind: "success", text: "AI settings saved." });
    router.refresh();
  }
  async function clear() {
    setClearing(true);
    const r = await clearChatHistory();
    setClearing(false);
    if (!r.ok) return show({ kind: "error", text: r.error });
    setConfirm(false);
    show({ kind: "success", text: r.deleted ? `Removed ${r.deleted} ${r.deleted === 1 ? "chat" : "chats"}.` : "There were no chats to remove." });
    router.refresh();
  }

  return (
    <>
      <div className="grid max-w-[1104px] grid-cols-2 gap-6">
        <section aria-label="What the assistant can read">
          <SectionLabel>What the AI can read</SectionLabel>
          <div className="flex flex-col gap-2">
            <ToggleRow icon={FileText} title="Use my files" meta="Notes and resources it can search and cite" checked={s.use_files} onChange={(v) => set("use_files", v)} />
            <ToggleRow icon={BookOpen} title="Use my journals" meta={s.use_journals ? "Private journals included" : "Off: private journals stay private"} checked={s.use_journals} onChange={(v) => set("use_journals", v)} />
            <ToggleRow icon={HeartHandshake} title="Companion mode" meta="A short daily check-in. It only suggests." checked={s.companion} onChange={(v) => set("companion", v)} />
          </div>
          <p className="mt-3 text-[13px] leading-[18px] text-muted">Deadlines, events and submissions are always available to the assistant. It reads only your own data and only writes when you press a suggested action.</p>
        </section>

        <section aria-label="Style and privacy">
          <SectionLabel>How it answers</SectionLabel>
          <div className="flex flex-col gap-2">
            <Row icon={MessageSquare} title="Tone" trailing={<Segmented label="Tone" value={s.tone} onChange={(v) => set("tone", v)} options={[{ value: "friendly", label: "Friendly" }, { value: "direct", label: "Direct" }, { value: "coach", label: "Coach" }]} />} />
            <Row icon={Ruler} title="Length" trailing={<Segmented label="Answer length" value={s.length} onChange={(v) => set("length", v)} options={[{ value: "short", label: "Short" }, { value: "detailed", label: "Detailed" }]} />} />
          </div>
          <SectionLabel className="mt-6">Privacy</SectionLabel>
          <div className="flex flex-col gap-2">
            <Row icon={Trash2} tone="danger" title="Clear AI chat history" meta="Remove all past chats, including journal chats" onClick={() => setConfirm(true)} />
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
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Clear all AI chats?"
        footer={
          <>
            <Button variant="danger" onClick={clear} loading={clearing}>
              Clear history
            </Button>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Keep my chats
            </Button>
          </>
        }
      >
        <p className="text-[14px] leading-[21px] text-muted">This removes every chat and message with the assistant. Your deadlines, files and journals are not touched. This cannot be undone.</p>
      </Modal>
    </>
  );
}
