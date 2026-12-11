"use client";
import { useState } from "react";
import { GraduationCap, Settings2 } from "lucide-react";
import { ButtonLink, Chip, EmptyState, Field, Select } from "@/components/ui";
import { ChatPanel } from "./chat-panel";
import { AssistantNote } from "./panel-frame";

export type DoubtFile = { id: string; name: string; module_id: string | null; kind: string };

/** Figma 33: pick a module (and optionally some notes), ask, see which notes were used. */
export function DoubtsView({ modules, files, filesOn, aiReady }: { modules: { id: string; name: string }[]; files: DoubtFile[]; filesOn: boolean; aiReady: boolean }) {
  const [moduleId, setModuleId] = useState(modules[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const inModule = files.filter((f) => !moduleId || f.module_id === moduleId);

  if (!filesOn)
    return (
      <ChatPanel
        threadId={null}
        initialMessages={[]}
        mode="doubts"
        activeChip="doubts"
        blocked={<EmptyState icon={Settings2} title="The assistant cannot read your files" body="Doubts are answered from your own notes, so this needs the “Use my files” setting. You can turn it off again any time." action={<ButtonLink href="/ai/settings" variant="primary">Open AI settings</ButtonLink>} />}
      />
    );

  if (modules.length === 0)
    return (
      <ChatPanel
        threadId={null}
        initialMessages={[]}
        mode="doubts"
        activeChip="doubts"
        blocked={<EmptyState icon={GraduationCap} title="No modules yet" body="Add a module and save some notes to it, then ask doubts about them here." action={<ButtonLink href="/home" variant="primary">Go to Home</ButtonLink>} />}
      />
    );

  const key = `${moduleId}|${picked.join(",")}`;
  return (
    <ChatPanel
      threadId={null}
      initialMessages={[]}
      mode="doubts"
      activeChip="doubts"
      context={{ module_id: moduleId, file_ids: picked.join(",") }}
      resetKey={key}
      aiReady={aiReady}
      placeholder="Ask a question about this module"
      suggestions={["What is stratified sampling?", "Explain the difference between probability and non-probability sampling", "What is the capital of Peru?"]}
      intro={
        <AssistantNote>
          Pick a module, then ask. I answer from your saved notes and name the ones I used. If your notes do not cover it, I say so and answer from general knowledge, labelled &ldquo;Not from your notes&rdquo;.
        </AssistantNote>
      }
      above={
        <div className="flex flex-col gap-3 rounded-[18px] border-[1.25px] border-line bg-tint-2 p-4">
          <Field label="Module" htmlFor="doubt-module" className="max-w-[320px]">
            <Select
              id="doubt-module"
              value={moduleId}
              onChange={(e) => {
                setModuleId(e.target.value);
                setPicked([]);
              }}
            >
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          {inModule.length ? (
            <div role="group" aria-label="Limit to these notes (optional)" className="flex flex-col gap-2">
              <span className="text-[11px] font-bold text-ink/80">Limit to these notes (optional)</span>
              <div className="flex flex-wrap gap-2">
                {inModule.map((f) => (
                  <Chip key={f.id} selected={picked.includes(f.id)} onClick={() => setPicked((c) => (c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id]))}>
                    {f.name}
                  </Chip>
                ))}
              </div>
              <span className="text-[12px] text-muted">{picked.length ? `Using ${picked.length} selected` : "Using every note in this module"}</span>
            </div>
          ) : (
            <p className="text-[12px] text-muted">This module has no saved notes yet. I can still answer from general knowledge, and I will say so. Add notes in Resources.</p>
          )}
        </div>
      }
    />
  );
}
