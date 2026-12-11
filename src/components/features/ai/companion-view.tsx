"use client";
import { CalendarClock, CalendarDays } from "lucide-react";
import { Chip, Row, SectionLabel } from "@/components/ui";
import type { Message } from "@/lib/types";
import { ChatPanel } from "./chat-panel";
import { AssistantNote } from "./panel-frame";

export type Fact = { id: string; kind: "deadline" | "event"; title: string; meta: string; href: string };
const MOODS = ["Great", "Okay", "Tired", "Stressed", "Overwhelmed"];

/** Figma 34: a daily check-in. Facts come straight from the database; the plan comes from the assistant (proposal only). */
export function CompanionView({ calendarOn, name, greeting, facts, threadId, initialMessages, aiReady }: { calendarOn: boolean; name: string; greeting: string; facts: Fact[]; threadId: string | null; initialMessages: Message[]; aiReady: boolean }) {
  return (
    <ChatPanel
      threadId={threadId}
      initialMessages={initialMessages}
      mode="companion"
      activeChip="companion"
      aiReady={aiReady}
      autoStart={threadId ? undefined : "Start my check-in and plan my day."}
      placeholder="Anything on your mind today?"
      intro={({ send, sending }) => (
        <div className="flex flex-col gap-4">
          <AssistantNote>
            {greeting}
            {name ? `, ${name}` : ""}. Want a quick check-in? I will look at what is due and what is on today, then suggest a small plan.
          </AssistantNote>
          <div className="ml-[40px] flex flex-col gap-4">
            <div>
              <SectionLabel>How are you feeling?</SectionLabel>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Mood check-in">
                {MOODS.map((m) => (
                  <Chip key={m} disabled={sending} onClick={() => void send(`I'm feeling ${m.toLowerCase()} today. Give me my check-in and a plan for today.`)}>
                    {m}
                  </Chip>
                ))}
              </div>
            </div>
            {facts.length ? (
              <div className="max-w-[560px]">
                <SectionLabel>Coming up</SectionLabel>
                <div className="flex flex-col gap-2">
                  {facts.map((f) => (
                    <Row key={`${f.kind}:${f.id}`} icon={f.kind === "deadline" ? CalendarClock : CalendarDays} title={f.title} meta={f.meta} href={f.href} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="max-w-[520px] text-[13px] text-muted">{calendarOn ? "Nothing due or scheduled in the next few days. Add deadlines on the Home page or import your timetable from Calendar." : "Calendar access is off, so I can't see what is due. Turn it on in AI settings for a fuller check-in."}</p>
            )}
            <div>
              <Chip selected disabled={sending} onClick={() => void send("Start my check-in and plan my day.")}>
                Start check-in
              </Chip>
            </div>
          </div>
        </div>
      )}
    />
  );
}
