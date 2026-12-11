"use client";
import { useState, useSyncExternalStore } from "react";
import { Check, Moon, Bell, CalendarClock, AtSign, Sparkles, BellOff } from "lucide-react";
import { Button, Modal, Field, Input, Row, Toggle, cx } from "@/components/ui";
import { useTheme } from "@/components/app/theme";
import { useToast } from "@/components/app/toast";
import { ACCENTS, ACCENT_ORDER } from "@/lib/theme";
import type { NotifySettings, Theme } from "@/lib/types";
import { saveAppearance, saveNotifyToggle, saveQuietHours } from "@/app/(app)/settings/actions";

const LABEL = (s: string) => s[0].toUpperCase() + s.slice(1);

export function AppearanceSection() {
  const { theme, accent, setTheme, setAccent } = useTheme();
  const toast = useToast();
  const systemDark = useSyncExternalStore(
    (cb) => {
      const mq = matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => matchMedia("(prefers-color-scheme: dark)").matches,
    () => false,
  );
  const dark = theme === "dark" || (theme === "system" && systemDark);

  async function changeTheme(next: Theme) {
    const prev = theme;
    setTheme(next);
    const res = await saveAppearance({ theme: next });
    if (res.error) {
      setTheme(prev);
      toast({ kind: "error", text: res.error });
    }
  }
  async function changeAccent(next: string) {
    if (next === accent) return;
    const prev = accent;
    setAccent(next);
    const res = await saveAppearance({ accent: next });
    if (res.error) {
      setAccent(prev);
      toast({ kind: "error", text: res.error });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Row
        title="Dark mode"
        meta="Easier on the eyes at night"
        icon={Moon}
        trailing={<Toggle checked={dark} onChange={(v) => changeTheme(v ? "dark" : "light")} label="Dark mode" />}
      />
      <div className="-mt-1 flex justify-end pr-5">
        <button
          type="button"
          aria-pressed={theme === "system"}
          onClick={() => changeTheme("system")}
          className="min-h-[24px] rounded px-1 text-[12px] font-medium text-accent-ink underline-offset-2 hover:underline aria-pressed:font-bold aria-pressed:no-underline"
        >
          {theme === "system" ? "Matching your device" : "Match system"}
        </button>
      </div>
      <div className="rounded-[22px] border-[1.25px] border-line bg-surface px-4 pb-5 pt-4">
        <p className="text-[14px] font-bold text-ink" id="palette-label">
          Colour palette
        </p>
        <p className="mt-1 text-[12px] text-muted">Pick an accent for buttons and highlights</p>
        <div role="radiogroup" aria-labelledby="palette-label" className="mt-4 grid grid-cols-8 gap-1">
          {ACCENT_ORDER.map((name) => {
            const sw = ACCENTS.find((a) => a.name === name)!.swatch;
            const on = accent === name;
            return (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => changeAccent(name)}
                className="group flex min-h-[44px] flex-col items-center gap-[6px] rounded-[14px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
              >
                <span
                  style={{ backgroundColor: sw }}
                  className={cx(
                    "inline-flex size-10 items-center justify-center rounded-full transition-shadow duration-150",
                    on ? "ring-2 ring-accent-strong ring-offset-2 ring-offset-surface" : "group-hover:ring-2 group-hover:ring-line group-hover:ring-offset-2 group-hover:ring-offset-surface",
                  )}
                >
                  {on ? <Check className="size-4 text-black/80" strokeWidth={3} aria-hidden /> : null}
                </span>
                <span className={cx("text-[11px]", on ? "font-bold text-ink" : "font-medium text-muted")}>{LABEL(name)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const ITEMS = [
  { key: "deadlines", title: "Deadline reminders", meta: "Before assignments are due", icon: CalendarClock, dflt: true },
  { key: "submissions", title: "Submission reminders", meta: "Before a scheduled send", icon: Bell, dflt: true },
  { key: "mentions", title: "Journal chat mentions", meta: "When someone tags you", icon: AtSign, dflt: true },
  { key: "ai_tips", title: "AI suggestions", meta: "Tips from your AI buddy", icon: Sparkles, dflt: false },
] as const;

function fmt12(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function NotificationsSection({ notify }: { notify: NotifySettings }) {
  const toast = useToast();
  const [state, setState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ITEMS.map((i) => [i.key, (notify as Record<string, unknown>)[i.key] === undefined ? i.dflt : Boolean((notify as Record<string, unknown>)[i.key])])),
  );
  const [quiet, setQuiet] = useState({ from: notify.quiet_from ?? "", to: notify.quiet_to ?? "" });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(quiet);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function toggle(key: string, value: boolean) {
    setState((s) => ({ ...s, [key]: value }));
    const res = await saveNotifyToggle(key, value);
    if (res.error) {
      setState((s) => ({ ...s, [key]: !value }));
      toast({ kind: "error", text: res.error });
    }
  }
  async function saveQuiet(clear = false) {
    const next = clear ? { from: "", to: "" } : draft;
    setSaving(true);
    setErr(null);
    const res = await saveQuietHours(next.from, next.to);
    setSaving(false);
    if (res.error) return setErr(res.error);
    setQuiet(next);
    setOpen(false);
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        {ITEMS.map((i) => (
          <Row key={i.key} title={i.title} meta={i.meta} icon={i.icon} trailing={<Toggle checked={state[i.key]} onChange={(v) => toggle(i.key, v)} label={i.title} />} />
        ))}
        <Row
          title="Quiet hours"
          meta={quiet.from && quiet.to ? `${fmt12(quiet.from)} to ${fmt12(quiet.to)}` : "Off"}
          icon={BellOff}
          onClick={() => {
            setDraft(quiet.from && quiet.to ? quiet : { from: "22:00", to: "07:00" });
            setErr(null);
            setOpen(true);
          }}
          chevron
        />
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Quiet hours"
        width={440}
        footer={
          <div className="flex justify-end gap-3">
            {quiet.from ? (
              <Button variant="outline" onClick={() => saveQuiet(true)} disabled={saving}>
                Turn off
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => saveQuiet()} loading={saving}>
              Save
            </Button>
          </div>
        }
      >
        <p className="mb-4 text-[13px] text-muted">Okidesk holds reminders during these hours.</p>
        <div className="flex gap-3">
          <Field label="From" htmlFor="qh-from" className="flex-1">
            <Input id="qh-from" type="time" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </Field>
          <Field label="To" htmlFor="qh-to" className="flex-1">
            <Input id="qh-to" type="time" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          </Field>
        </div>
        {err ? (
          <p role="alert" className="mt-3 text-[13px] font-medium text-danger">
            {err}
          </p>
        ) : null}
      </Modal>
    </>
  );
}
