"use client";
import { useState, useTransition } from "react";
import { CalendarDays, Link2, RefreshCw } from "lucide-react";
import { Button, Modal, Row, StatusPill } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { disconnectConnection } from "@/app/(app)/settings/connections/actions";
import { syncConnection } from "@/app/(app)/settings/connections/sync-action";

export type ConnectionView = { id: string; provider: string; title: string; meta: string; status: "connected" | "error" | "disconnected"; canSync: boolean };

export function ConnectionRow({ c }: { c: ConnectionView }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [syncing, startSync] = useTransition();
  const [removing, startRemove] = useTransition();
  const Icon = c.provider === "google_calendar" ? CalendarDays : Link2;

  function sync() {
    startSync(async () => {
      const res = await syncConnection(c.id);
      toast(res.error ? { kind: "error", text: res.error } : { kind: "success", text: res.message ?? "Synced." });
    });
  }
  function remove() {
    startRemove(async () => {
      const res = await disconnectConnection(c.id);
      if (res.error) return toast({ kind: "error", text: res.error });
      setConfirm(false);
      toast({ kind: "success", text: `${c.title} disconnected. Events already imported stay in your calendar.` });
    });
  }

  return (
    <>
      <Row
        title={c.title}
        meta={c.meta}
        icon={Icon}
        badge={c.status === "error" ? <StatusPill tone="danger">Needs attention</StatusPill> : undefined}
        trailing={
          <span className="flex items-center gap-2">
            {c.canSync ? (
              <Button size="sm" variant="secondary" icon={RefreshCw} loading={syncing} onClick={sync}>
                Sync now
              </Button>
            ) : null}
            <Button size="sm" variant="secondary" onClick={() => setConfirm(true)}>
              Disconnect
            </Button>
          </span>
        }
      />
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Disconnect ${c.title}?`}
        width={440}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Keep it
            </Button>
            <Button variant="danger" loading={removing} onClick={remove}>
              Disconnect
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-muted">Okidesk stops reading this calendar. Events you already imported stay in your calendar. You can connect it again any time.</p>
      </Modal>
    </>
  );
}
