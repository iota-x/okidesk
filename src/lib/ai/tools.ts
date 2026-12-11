import "server-only";
import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, expandEvent } from "@/lib/calendar";
import { dueLabel, isoToLocal, localToISO, timeLabel, dateLabel } from "@/lib/format";
import type { Brief, CalEvent, Deadline, Module, OkiFile, Submission } from "@/lib/types";
import { DEADLINE_RANGES, eventWindow, isDayKey, resolveRange, sanitizeStepDate, todayKey } from "./dates";
import { keywords, orIlike, score, snippet } from "./search";
import { sourceHref, type RichSource } from "./sources";
import type { Proposal } from "./proposals";
import type { AiPrefs } from "./settings";

export type ToolEnv = {
  /** Session client: RLS limits every query to the signed-in student. */
  supabase: SupabaseClient;
  tz: string;
  now: Date;
  settings: AiPrefs;
  /** the signed-in student: journals they own count as private, others as shared */
  userId: string;
};

/**
 * Tools the model can call. Every call reads only the signed-in student's rows
 * (session client + RLS). Rows returned are remembered in `candidates`;
 * proposals the model makes are remembered in `proposals`.
 */
export async function createTools(env: ToolEnv) {
  const { supabase, tz, now, settings, userId } = env;
  const candidates: RichSource[] = [];
  const proposals: Proposal[] = [];
  const today = todayKey(now, tz);

  const { data: modData } = await supabase.from("oki_modules").select("*").eq("archived", false).order("created_at");
  const modules = (modData ?? []) as Module[];
  const modName = (id: string | null) => modules.find((m) => m.id === id)?.name ?? null;
  const modByName = (q?: string | null) => {
    if (!q) return null;
    const s = q.toLowerCase();
    return modules.find((m) => m.name.toLowerCase() === s || m.code?.toLowerCase() === s) ?? modules.find((m) => m.name.toLowerCase().includes(s) || m.code?.toLowerCase().includes(s) || s.includes(m.name.toLowerCase())) ?? null;
  };

  const cite = (s: RichSource) => {
    candidates.push(s);
  };
  const fail = (e: { message: string } | null) => ({ error: `Could not read your data: ${e?.message ?? "unknown error"}` });

  const tools = {
    list_deadlines: tool({
      description:
        "List the student's deadlines. range: this_week (today to Sunday), next_7_days, next_30_days, overdue (late and not done), or all. Optional module name or code. Finished deadlines are only included for 'all'.",
      inputSchema: z.object({ range: z.enum(DEADLINE_RANGES as [string, ...string[]]).default("this_week"), module: z.string().optional() }),
      execute: async ({ range, module }) => {
        const r = resolveRange(range as (typeof DEADLINE_RANGES)[number], now, tz);
        let q = supabase.from("oki_deadlines").select("*").order("due_at").limit(40);
        if (r.fromISO) q = q.gte("due_at", r.fromISO);
        if (r.toISO) q = q.lt("due_at", r.toISO);
        if (range !== "all") q = q.neq("status", "done");
        const mod = modByName(module);
        if (module && !mod) return { range: r.label, deadlines: [], note: `No module matches "${module}". Modules: ${modules.map((m) => m.name).join(", ") || "none"}.` };
        if (mod) q = q.eq("module_id", mod.id);
        const { data, error } = await q;
        if (error) return fail(error);
        const rows = (data ?? []) as Deadline[];
        for (const d of rows) cite({ type: "deadline", id: d.id, title: d.title, href: sourceHref("deadline", d.id), meta: `${dueLabel(d.due_at, tz, now)} · Deadline` });
        return {
          range: r.label,
          count: rows.length,
          deadlines: rows.map((d) => ({
            id: d.id,
            title: d.title,
            module: modName(d.module_id),
            due: `${dateLabel(d.due_at, tz)} ${timeLabel(d.due_at, tz)}`,
            due_date: isoToLocal(d.due_at, tz).date,
            weekday: new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" }).format(new Date(d.due_at)),
            status: d.status,
            weight: d.weight,
            overdue: d.status !== "done" && new Date(d.due_at) < now,
            notes: d.notes,
          })),
        };
      },
    }),

    list_events: tool({
      description: "List timetable events (classes, exams, other events) between two local dates, inclusive. Weekly classes are expanded into each occurrence. Dates are YYYY-MM-DD in the student's time zone. Defaults to today through 7 days ahead.",
      inputSchema: z.object({ from: z.string().optional().describe("YYYY-MM-DD"), to: z.string().optional().describe("YYYY-MM-DD") }),
      execute: async ({ from, to }) => {
        const w = eventWindow(from, to, today);
        const lo = localToISO(addDays(w.from, -1), "00:00", tz);
        const hi = localToISO(addDays(w.to, 1), "00:00", tz);
        const { data, error } = await supabase.from("oki_events").select("*").lt("starts_at", hi).or(`repeat.eq.weekly,starts_at.gte.${lo}`).order("starts_at").limit(300);
        if (error) return fail(error);
        const items = ((data ?? []) as CalEvent[]).flatMap((e) => expandEvent(e, w.from, w.to, tz)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 60);
        for (const it of items) cite({ type: "event", id: it.id, title: it.title, href: sourceHref("event", it.id), meta: `${dueLabel(it.startsAt, tz, now)} · ${it.kind === "exam" ? "Exam" : "Event"}` });
        return {
          from: w.from,
          to: w.to,
          count: items.length,
          events: items.map((it) => ({
            id: it.id,
            title: it.title,
            kind: it.kind,
            module: modName(it.moduleId),
            date: it.day,
            weekday: new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" }).format(new Date(it.startsAt)),
            start: it.allDay ? "all day" : timeLabel(it.startsAt, tz),
            end: it.endsAt && !it.allDay ? timeLabel(it.endsAt, tz) : null,
            location: it.location,
            repeats_weekly: it.repeats,
          })),
        };
      },
    }),

    get_brief: tool({
      description: "Get a brief (the assignment description) with its text, summary and saved plan. Pass the deadline_id, or words from the brief or deadline title in query.",
      inputSchema: z.object({ deadline_id: z.string().optional(), query: z.string().optional() }),
      execute: async ({ deadline_id, query }) => {
        const { data, error } = await supabase.from("oki_briefs").select("*, deadline:oki_deadlines(id,title,due_at,status)").limit(60);
        if (error) return fail(error);
        type Row = Brief & { deadline: { id: string; title: string; due_at: string; status: string } | null };
        let rows = (data ?? []) as unknown as Row[];
        if (deadline_id) rows = rows.filter((b) => b.deadline_id === deadline_id);
        else if (query) {
          const w = keywords(query);
          rows = rows
            .map((b) => ({ b, s: score(`${b.title} ${b.deadline?.title ?? ""}`, w) }))
            .filter((x) => x.s > 0)
            .sort((a, b) => b.s - a.s)
            .map((x) => x.b);
        }
        rows = rows.slice(0, 2);
        if (!rows.length) return { briefs: [], note: "No brief matches. The student can add a brief from a deadline page." };
        for (const b of rows) cite({ type: "brief", id: b.id, title: b.title, href: sourceHref("brief", b.id, { deadlineId: b.deadline_id }), meta: "Brief" });
        return {
          briefs: rows.map((b) => ({
            id: b.id,
            deadline_id: b.deadline_id,
            title: b.title,
            deadline: settings.use_calendar && b.deadline ? { title: b.deadline.title, due: `${dateLabel(b.deadline.due_at, tz)} ${timeLabel(b.deadline.due_at, tz)}`, status: b.deadline.status } : null,
            body: settings.use_files ? b.body.slice(0, 6000) : "(hidden: the student switched off AI access to files)",
            summary: b.summary,
            plan: b.plan,
          })),
        };
      },
    }),

    list_modules: tool({
      description: "List the student's modules (courses) with tutor and room.",
      inputSchema: z.object({}),
      execute: async () => {
        for (const m of modules) cite({ type: "module", id: m.id, title: m.name, href: sourceHref("module", m.id), meta: "Module" });
        return { modules: modules.map((m) => ({ id: m.id, code: m.code, name: m.name, tutor: m.tutor, room: m.room })) };
      },
    }),

    get_submissions: tool({
      description: "List the student's submissions (hand-ins), optionally filtered by status: draft, scheduled, submitted, graded, cancelled.",
      inputSchema: z.object({ status: z.enum(["draft", "scheduled", "submitted", "graded", "cancelled"]).optional() }),
      execute: async ({ status }) => {
        let q = supabase.from("oki_submissions").select("*").order("updated_at", { ascending: false }).limit(30);
        if (status) q = q.eq("status", status);
        const { data, error } = await q;
        if (error) return fail(error);
        const rows = (data ?? []) as Submission[];
        for (const s of rows) cite({ type: "submission", id: s.id, title: s.title, href: sourceHref("submission", s.id), meta: `${s.status} · Submission` });
        return {
          count: rows.length,
          submissions: rows.map((s) => ({
            id: s.id,
            title: s.title,
            status: s.status,
            planned_for: s.scheduled_for ? `${dateLabel(s.scheduled_for, tz)} ${timeLabel(s.scheduled_for, tz)}` : null,
            submitted_at: s.submitted_at ? `${dateLabel(s.submitted_at, tz)} ${timeLabel(s.submitted_at, tz)}` : null,
            grade: s.grade,
          })),
        };
      },
    }),

    propose_create_deadline: tool({
      description: "Offer the student a button that creates a deadline. Use only when they ask to add or track one, or when you found one that is missing. This does NOT create it.",
      inputSchema: z.object({
        title: z.string().min(1).max(160),
        due_date: z.string().describe("YYYY-MM-DD, student's local date"),
        time: z.string().optional().describe("HH:MM 24h, default 23:59"),
        module: z.string().optional().describe("module name or code"),
      }),
      execute: async ({ title, due_date, time, module }) => {
        if (!isDayKey(due_date)) return { ok: false, error: "due_date must be YYYY-MM-DD" };
        if (due_date < today) return { ok: false, error: "due_date is in the past; ask the student for the right date" };
        const mod = modByName(module);
        proposals.push({ kind: "create_deadline", label: `Create deadline: ${title}`, title, due_date, time: time && /^\d{2}:\d{2}$/.test(time) ? time : null, module_id: mod?.id ?? null });
        return { ok: true, note: "A button was shown to the student. It is not created until they click it. Do not say it was added." };
      },
    }),

    propose_save_plan: tool({
      description: "Offer the student a button that saves a step-by-step plan to a brief. Needs the brief's id (from get_brief). Step dates must be between today and the brief's deadline. This does NOT save it.",
      inputSchema: z.object({
        brief_id: z.string(),
        steps: z.array(z.object({ step: z.string().min(1).max(300), due_date: z.string().optional().describe("YYYY-MM-DD") })).min(1).max(10),
      }),
      execute: async ({ brief_id, steps }) => {
        const { data: b } = await supabase.from("oki_briefs").select("id,deadline_id").eq("id", brief_id).maybeSingle();
        if (!b) return { ok: false, error: "That brief does not exist, so a plan cannot be saved to it. Call get_brief to get the right brief id." };
        const { data: d } = b.deadline_id ? await supabase.from("oki_deadlines").select("due_at").eq("id", b.deadline_id).maybeSingle() : { data: null };
        const last = d ? isoToLocal(d.due_at, tz).date : null;
        proposals.push({
          kind: "save_plan",
          label: "Save plan to brief",
          brief_id,
          deadline_id: b.deadline_id,
          steps: steps.map((s) => ({ step: s.step, due: sanitizeStepDate(s.due_date, today, last) })),
        });
        return { ok: true, note: "A button was shown to the student. It is not saved until they click it. Do not say it was saved." };
      },
    }),
  };

  const searchFiles = tool({
      description: "Search the student's saved files, links and notes by name and text content. Optionally limit to a module name. Returns snippets.",
      inputSchema: z.object({ query: z.string().min(1), module: z.string().optional() }),
      execute: async ({ query, module }) => {
        const words = keywords(query);
        if (!words.length) return { files: [], note: "The query had no usable words." };
        let q = supabase.from("oki_files").select("*").or(orIlike(["name", "text_content"], words)).order("created_at", { ascending: false }).limit(12);
        const mod = modByName(module);
        if (module && !mod) return { files: [], note: `No module matches "${module}".` };
        if (mod) q = q.eq("module_id", mod.id);
        const { data, error } = await q;
        if (error) return fail(error);
        const rows = (data ?? []) as OkiFile[];
        for (const f of rows) cite({ type: "file", id: f.id, title: f.name, href: sourceHref("file", f.id), meta: [modName(f.module_id), f.kind === "note" ? "Note" : f.kind === "link" ? "Link" : "File"].filter(Boolean).join(" · ") });
        return {
          count: rows.length,
          files: rows.map((f) => ({ id: f.id, name: f.name, kind: f.kind, module: modName(f.module_id), url: f.url, snippet: snippet(f.text_content, words) })),
        };
      },
  });

  const searchJournals = tool({
      description: "Search the student's journal entries by title and text (only the kinds they allowed: their own private ones and/or ones shared with them). Returns snippets.",
      inputSchema: z.object({ query: z.string().min(1) }),
      execute: async ({ query }) => {
        const words = keywords(query);
        if (!words.length) return { journals: [], note: "The query had no usable words." };
        const { data, error } = await supabase.from("oki_journals").select("id,title,plain_text,module_id,updated_at,user_id").or(orIlike(["title", "plain_text"], words)).order("updated_at", { ascending: false }).limit(24);
        if (error) return fail(error);
        // Owned entries are private; entries other people shared with the student are shared.
        const rows = (data ?? []).filter((j) => (j.user_id === userId ? settings.use_private_journals : settings.use_shared_journals)).slice(0, 8);
        for (const j of rows) cite({ type: "journal", id: j.id, title: j.title, href: sourceHref("journal", j.id), meta: ["Journal", modName(j.module_id)].filter(Boolean).join(" · ") });
        return { count: rows.length, journals: rows.map((j) => ({ id: j.id, title: j.title, module: modName(j.module_id), updated: dateLabel(j.updated_at, tz), snippet: snippet(j.plain_text, words, 300) })) };
      },
  });

  const { list_deadlines, list_events, get_submissions, ...always } = tools;
  const allowed = {
    ...always,
    ...(settings.use_calendar ? { list_deadlines, list_events } : {}),
    ...(settings.use_submissions ? { get_submissions } : {}),
    ...(settings.use_files ? { search_files: searchFiles } : {}),
    ...(settings.use_private_journals || settings.use_shared_journals ? { search_journals: searchJournals } : {}),
  };

  return {
    tools: allowed,
    candidates,
    proposals,
    modules,
  };
}
