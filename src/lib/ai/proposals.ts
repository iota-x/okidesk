// Proposed actions: the assistant never writes data itself. It proposes, the
// student clicks a button, and only then a server action writes.
// Stored without a schema change: appended to the assistant message content as
// <oki-actions>JSON</oki-actions> and stripped before display or model history.
import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const proposalSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create_deadline"),
    label: z.string().max(120),
    title: z.string().min(1).max(160),
    due_date: day,
    time: z.string().regex(/^\d{2}:\d{2}$/).nullish(),
    module_id: z.string().uuid().nullish(),
    applied: z.boolean().optional(),
    href: z.string().optional(),
  }),
  z.object({
    kind: z.literal("save_plan"),
    label: z.string().max(120),
    brief_id: z.string().uuid(),
    deadline_id: z.string().uuid().nullish(),
    summary: z.string().max(4000).nullish(),
    steps: z.array(z.object({ step: z.string().min(1).max(300), due: day.nullish() })).min(1).max(12),
    applied: z.boolean().optional(),
    href: z.string().optional(),
  }),
]);
export type Proposal = z.infer<typeof proposalSchema>;

const OPEN = "<oki-actions>";
const CLOSE = "</oki-actions>";

export function withProposals(text: string, proposals: Proposal[]): string {
  if (!proposals.length) return text;
  return `${text.trimEnd()}\n\n${OPEN}${JSON.stringify(proposals)}${CLOSE}`;
}

/** Split stored content into display text and validated proposals. */
export function splitContent(content: string): { text: string; proposals: Proposal[] } {
  const i = content.lastIndexOf(OPEN);
  if (i < 0) return { text: content, proposals: [] };
  const j = content.indexOf(CLOSE, i);
  const text = content.slice(0, i).trimEnd();
  if (j < 0) return { text, proposals: [] };
  try {
    const raw = JSON.parse(content.slice(i + OPEN.length, j));
    const parsed = z.array(proposalSchema).safeParse(raw);
    return { text, proposals: parsed.success ? parsed.data : [] };
  } catch {
    return { text, proposals: [] };
  }
}
