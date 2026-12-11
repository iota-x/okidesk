"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ClipboardList, Pencil, Plus } from "lucide-react";
import { Button, Field, IconTile, Input, Modal, Select, Textarea, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { createDeadline, deleteDeadline, setDeadlineStatus, updateDeadline } from "@/app/(app)/courses/actions";
import { useRun } from "./use-run";
import type { DeadlineStatus } from "@/lib/types";

/** Everything a deadline row needs, already formatted on the server in the student's time zone. */
export type DeadlineVM = {
  id: string;
  title: string;
  meta: string;
  status: DeadlineStatus;
  overdue: boolean;
  moduleId: string | null;
  weight: string | null;
  date: string; // YYYY-MM-DD local
  time: string; // HH:MM local
};

const STATUS: { value: DeadlineStatus; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "doing", label: "Doing" },
  { value: "done", label: "Done" },
];

/** To do / Doing / Done switch. Updates instantly, rolls back with a message if saving fails. */
export function StatusChips({ id, status, onChanged }: { id: string; status: DeadlineStatus; onChanged?: (s: DeadlineStatus) => void }) {
  const toast = useToast();
  const [value, setValue] = useState(status);
  const [prev, setPrev] = useState(status);
  if (status !== prev) {
    setPrev(status);
    setValue(status);
  }
  const { run, pending } = useRun();
  return (
    <div role="radiogroup" aria-label="Status" aria-busy={pending || undefined} className="flex shrink-0 gap-1">
      {STATUS.map((s) => (
        <button
          key={s.value}
          type="button"
          role="radio"
          aria-checked={value === s.value}
          disabled={pending}
          onClick={() => {
            if (value === s.value) return;
            const before = value;
            setValue(s.value);
            run(
              async () => {
                const r = await setDeadlineStatus(id, s.value);
                if ("error" in r && r.error) {
                  setValue(before);
                  toast({ kind: "error", text: r.error });
                }
                return r;
              },
              () => onChanged?.(s.value),
            );
          }}
          className={cx(
            "inline-flex h-9 min-w-[44px] items-center justify-center rounded-full border-[1.25px] px-3 text-[12px] transition-colors duration-150 disabled:opacity-70",
            value === s.value ? "border-accent-line bg-primary-grad font-bold text-ink" : "border-line bg-surface font-medium text-ink hover:bg-tint-2 active:bg-tint",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function DeadlineModal({
  open,
  onClose,
  modules,
  deadline,
  moduleId,
  withBrief,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  modules: { id: string; name: string }[];
  deadline?: DeadlineVM;
  moduleId?: string | null;
  withBrief?: boolean;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, error, setError } = useRun();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const close = () => {
    setError(null);
    setConfirmDelete(false);
    onClose();
  };
  const formId = "deadline-form";
  return (
    <Modal
      open={open}
      onClose={close}
      title={deadline ? "Edit deadline" : "Add deadline"}
      footer={
        confirmDelete ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-ink">Delete this deadline? Its brief goes too. Files and journals stay, but lose the link.</p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Keep it
              </Button>
              <Button
                variant="danger"
                loading={pending}
                onClick={() =>
                  run(
                    () => deleteDeadline(deadline!.id),
                    () => {
                      close();
                      toast({ kind: "success", text: "Deadline deleted" });
                      onDeleted?.();
                    },
                  )
                }
              >
                Delete deadline
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            {deadline ? (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-3">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form={formId} loading={pending}>
                {deadline ? "Save changes" : "Add deadline"}
              </Button>
            </div>
          </div>
        )
      }
    >
      {open ? (
        <form
          id={formId}
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(
              () => (deadline ? updateDeadline(deadline.id, fd) : createDeadline(fd)),
              () => {
                close();
                toast({ kind: "success", text: deadline ? "Deadline updated" : "Deadline added" });
                router.refresh();
              },
            );
          }}
        >
          <Field label="Title" htmlFor="d-title">
            <Input id="d-title" name="title" defaultValue={deadline?.title ?? ""} placeholder="Essay draft" autoFocus />
          </Field>
          <Field label="Course" htmlFor="d-module">
            <Select id="d-module" name="module_id" defaultValue={deadline?.moduleId ?? moduleId ?? ""}>
              <option value="">No course</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Due date" htmlFor="d-date">
              <Input id="d-date" name="date" type="date" defaultValue={deadline?.date ?? ""} />
            </Field>
            <Field label="Due time" htmlFor="d-time">
              <Input id="d-time" name="time" type="time" defaultValue={deadline?.time ?? "23:00"} />
            </Field>
          </div>
          <Field label="Weight (optional)" htmlFor="d-weight" hint="For example 30%">
            <Input id="d-weight" name="weight" defaultValue={deadline?.weight ?? ""} placeholder="30%" />
          </Field>
          {!deadline && withBrief !== false ? (
            <Field label="Brief (optional)" htmlFor="d-brief" hint="Paste the assignment text. You can also add it later.">
              <Textarea id="d-brief" name="brief" rows={4} placeholder="Write a 2,000-word essay on..." className="rounded-[18px]!" />
            </Field>
          ) : null}
          {error ? (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </Modal>
  );
}

export function AddDeadlineButton({
  modules,
  moduleId,
  variant = "outline",
  label = "Add deadline",
}: {
  modules: { id: string; name: string }[];
  moduleId?: string | null;
  variant?: "outline" | "secondary" | "primary";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant={variant} icon={Plus} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <DeadlineModal open={open} onClose={() => setOpen(false)} modules={modules} moduleId={moduleId} />
    </>
  );
}

/** Edit button used in the brief page header. */
export function EditDeadlineButton({ deadline, modules }: { deadline: DeadlineVM; modules: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" icon={Pencil} onClick={() => setOpen(true)}>
        Edit deadline
      </Button>
      <DeadlineModal
        open={open}
        onClose={() => setOpen(false)}
        modules={modules}
        deadline={deadline}
        onDeleted={() => router.push(deadline.moduleId ? `/courses/${deadline.moduleId}` : "/home")}
      />
    </>
  );
}

/** A deadline pill with status switch and edit, used on the course page. */
export function DeadlineRow({ d, modules }: { d: DeadlineVM; modules: { id: string; name: string }[] }) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState(d.status);
  return (
    <>
      <div
        className={cx(
          "flex min-h-[60px] w-full items-center gap-2 rounded-[30px] border-[1.25px] bg-surface py-[10px] pl-[11px] pr-2",
          d.overdue && status !== "done" ? "border-danger/40" : "border-line",
          status === "done" && "opacity-80",
        )}
      >
        <Link href={`/briefs/${d.id}`} className="flex min-w-0 flex-1 items-center gap-[14px] rounded-full">
          <IconTile icon={ClipboardList} tone={d.overdue && status !== "done" ? "danger" : "tint"} />
          <span className="min-w-0 flex-1">
            <span className={cx("block truncate text-[14px] font-bold leading-[18px] text-ink", status === "done" && "line-through decoration-muted")}>{d.title}</span>
            <span className="mt-[3px] block truncate text-[12px] font-medium leading-[16px] text-muted">
              {d.overdue && status !== "done" ? <span className="text-warn">Overdue · </span> : null}
              {d.meta}
            </span>
          </span>
        </Link>
        <StatusChips id={d.id} status={d.status} onChanged={setStatus} />
        <button
          type="button"
          aria-label={`Edit ${d.title}`}
          onClick={() => setEditing(true)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-tint-2 active:bg-tint"
        >
          <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <DeadlineModal open={editing} onClose={() => setEditing(false)} modules={modules} deadline={d} />
    </>
  );
}
