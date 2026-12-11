"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { Button, Field, IconTile, Input, Modal, Row, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import { createModule, setModuleArchived, updateModule } from "@/app/(app)/courses/actions";
import { COLOR_DOT, MODULE_COLORS } from "./shared";
import { useRun } from "./use-run";
import type { Module } from "@/lib/types";

const FORM_ID = "module-form";

export function ModuleModal({ open, onClose, module }: { open: boolean; onClose: () => void; module?: Module }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, error, setError } = useRun();
  const [color, setColor] = useState(module?.color ?? "sky");
  const close = () => {
    setError(null);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={module ? "Edit course" : "Add course"}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={FORM_ID} loading={pending}>
            {module ? "Save changes" : "Add course"}
          </Button>
        </div>
      }
    >
      {open ? (
        <form
          id={FORM_ID}
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            run(
              () => (module ? updateModule(module.id, fd) : createModule(fd)),
              (r) => {
                onClose();
                toast({ kind: "success", text: module ? "Course updated" : "Course added" });
                if (!module && r.ok && r.id) router.push(`/courses/${r.id}`);
              },
            );
          }}
        >
          <Field label="Course name" htmlFor="m-name">
            <Input id="m-name" name="name" defaultValue={module?.name ?? ""} placeholder="Design History" autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code" htmlFor="m-code">
              <Input id="m-code" name="code" defaultValue={module?.code ?? ""} placeholder="DH201" />
            </Field>
            <Field label="Room" htmlFor="m-room">
              <Input id="m-room" name="room" defaultValue={module?.room ?? ""} placeholder="B-204" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tutor" htmlFor="m-tutor">
              <Input id="m-tutor" name="tutor" defaultValue={module?.tutor ?? ""} placeholder="Dr. Meera Iyer" />
            </Field>
            <Field label="Tutor email" htmlFor="m-email">
              <Input id="m-email" name="tutor_email" type="email" defaultValue={module?.tutor_email ?? ""} placeholder="name@university.edu" />
            </Field>
          </div>
          <Field label="Colour">
            <input type="hidden" name="color" value={color} />
            <div role="radiogroup" aria-label="Course colour" className="-ml-1 flex flex-wrap gap-0.5">
              {MODULE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                  className="inline-flex size-11 items-center justify-center rounded-full"
                >
                  <span
                    className={cx(
                      "size-7 rounded-full border-2 transition-[box-shadow]",
                      COLOR_DOT[c],
                      color === c ? "border-surface ring-2 ring-accent-strong" : "border-transparent",
                    )}
                  />
                </button>
              ))}
            </div>
          </Field>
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

/** The accent "Add course" row on Home. */
export function AddCourseRow() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row title="Add course" tone="accent" leading={<IconTile icon={Plus} tone="outline" />} onClick={() => setOpen(true)} chevron={false} />
      <ModuleModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function AddFirstCourseButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>
        Add your first course
      </Button>
      <ModuleModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Edit + archive controls in the course page header. */
export function CourseActions({ module }: { module: Module }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { run, pending, error, setError } = useRun();
  const archived = module.archived;
  return (
    <>
      <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
        Edit
      </Button>
      {archived ? (
        <Button
          variant="outline"
          icon={ArchiveRestore}
          loading={pending}
          onClick={() => run(() => setModuleArchived(module.id, false), () => toast({ kind: "success", text: "Course restored" }))}
        >
          Restore
        </Button>
      ) : (
        <Button variant="outline" icon={Archive} onClick={() => setConfirming(true)}>
          Archive
        </Button>
      )}
      <ModuleModal key={module.id + module.name} open={editing} onClose={() => setEditing(false)} module={module} />
      <Modal
        open={confirming}
        onClose={() => {
          setConfirming(false);
          setError(null);
        }}
        title={`Archive ${module.name}?`}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                run(
                  () => setModuleArchived(module.id, true),
                  () => {
                    setConfirming(false);
                    toast({ kind: "success", text: "Course archived. Restore it from this page any time." });
                    router.push("/home");
                  },
                )
              }
            >
              Archive course
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-muted">
          It disappears from Home and the course list. Its deadlines, files and journals are kept, and you can restore the course later.
        </p>
        {error ? (
          <p role="alert" className="mt-3 text-[13px] font-medium text-danger">
            {error}
          </p>
        ) : null}
      </Modal>
    </>
  );
}
