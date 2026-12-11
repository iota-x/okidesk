"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { deleteEvent } from "@/app/(app)/calendar/actions";
import { useRun } from "./use-run";

export function DeleteEventButton({ id, title, repeats }: { id: string; title: string; repeats: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { run, pending, error, setError } = useRun();
  const close = () => {
    setOpen(false);
    setError(null);
  };
  return (
    <>
      <Button variant="danger" icon={Trash2} onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={`Delete ${title}?`}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={close}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                run(
                  () => deleteEvent(id),
                  () => {
                    toast({ kind: "success", text: "Event deleted" });
                    router.push("/calendar");
                  },
                )
              }
            >
              Delete event
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-muted">{repeats ? "This removes every week it repeats, not just one class. " : ""}You can&apos;t undo this.</p>
        {error ? (
          <p role="alert" className="mt-3 text-[13px] font-medium text-danger">
            {error}
          </p>
        ) : null}
      </Modal>
    </>
  );
}
