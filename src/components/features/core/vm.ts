import { dueLabel, isoToLocal } from "@/lib/format";
import type { Deadline } from "@/lib/types";
import type { DeadlineVM } from "./deadline-ui";

/** Server-side: format a deadline for the client row/modals in the student's time zone. */
export function deadlineVM(d: Deadline, tz: string, now = new Date()): DeadlineVM {
  const local = isoToLocal(d.due_at, tz);
  return {
    id: d.id,
    title: d.title,
    meta: `Due ${dueLabel(d.due_at, tz, now)}${d.weight ? ` · ${d.weight}` : ""}`,
    status: d.status,
    overdue: d.status !== "done" && new Date(d.due_at) < now,
    moduleId: d.module_id,
    weight: d.weight,
    date: local.date,
    time: local.time,
  };
}
