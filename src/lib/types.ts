// Row types for the oki_* tables (see supabase/migrations/0001_okidesk_schema.sql)

export type Theme = "light" | "dark" | "system";

export type AiSettings = {
  tone: "friendly" | "direct" | "coach";
  length: "short" | "detailed";
  use_files: boolean;
  use_journals: boolean;
  companion: boolean;
};

export type NotifySettings = {
  deadlines: boolean;
  submissions: boolean;
  mentions?: boolean;
  ai_tips?: boolean;
  daily?: boolean;
  quiet_from?: string; // "22:00"
  quiet_to?: string;   // "07:00"
};

export type Profile = {
  id: string;
  name: string;
  icon: string;
  phone: string | null;
  university: string | null;
  course: string | null;
  theme: Theme;
  accent: string;
  ai_settings: AiSettings;
  notify: NotifySettings;
  onboarded: boolean;
  created_at: string;
  updated_at: string;
};

export type Module = {
  id: string;
  user_id: string;
  code: string | null;
  name: string;
  color: string;
  tutor: string | null;
  tutor_email: string | null;
  room: string | null;
  archived: boolean;
  created_at: string;
};

export type EventKind = "class" | "event" | "exam" | "other";
export type CalEvent = {
  id: string;
  user_id: string;
  module_id: string | null;
  title: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  repeat: "none" | "weekly";
  repeat_until: string | null;
  notes: string | null;
  source: "manual" | "import" | "google";
  external_id: string | null;
  created_at: string;
};

export type DeadlineStatus = "todo" | "doing" | "done";
export type Deadline = {
  id: string;
  user_id: string;
  module_id: string | null;
  title: string;
  due_at: string;
  status: DeadlineStatus;
  weight: string | null;
  notes: string | null;
  source: "manual" | "import" | "google" | "ai";
  created_at: string;
  updated_at: string;
};

export type PlanStep = { step: string; done: boolean; due?: string | null };
export type Brief = {
  id: string;
  user_id: string;
  deadline_id: string | null;
  module_id: string | null;
  title: string;
  body: string;
  file_id: string | null;
  summary: string | null;
  plan: PlanStep[] | null;
  created_at: string;
  updated_at: string;
};

export type FileKind = "file" | "link" | "note";
export type OkiFile = {
  id: string;
  user_id: string;
  module_id: string | null;
  deadline_id: string | null;
  kind: FileKind;
  name: string;
  url: string | null;
  storage_path: string | null;
  mime: string | null;
  size: number | null;
  text_content: string | null;
  tags: string[];
  is_draft: boolean;
  created_at: string;
};

export type JournalBlock =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "heading"; text: string }
  | { id: string; type: "checklist"; items: { id: string; text: string; done: boolean }[] }
  | { id: string; type: "quote"; text: string }
  | { id: string; type: "image"; file_id: string; caption?: string };

/** Figma 08: free-form canvas. Stored in oki_journals.content (legacy block arrays are converted on load). */
export type CanvasItemType = "note" | "text" | "shape" | "file";
export type CanvasItem = {
  id: string;
  type: CanvasItemType;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  shape?: "rect" | "ellipse";
  file_id?: string;
  file_name?: string;
  author?: string;      // display name of who added it (chip under the note)
  color?: "tint" | "accent" | "plain";
};
export type CanvasLine = { id: string; from: string; to: string };
export type JournalCanvas = { version: 2; items: CanvasItem[]; lines: CanvasLine[] };

export type Journal = {
  id: string;
  user_id: string;
  module_id: string | null;
  deadline_id: string | null;
  title: string;
  content: JournalCanvas | JournalBlock[];
  plain_text: string;
  mood: string | null;
  visibility: "private" | "shared";
  owner_name: string | null;
  created_at: string;
  updated_at: string;
};

export type JournalShare = {
  id: string;
  journal_id: string;
  owner_id: string;
  email: string;
  role: "viewer" | "editor";
  created_at: string;
};

export type JournalComment = {
  id: string;
  journal_id: string;
  user_id: string;
  author_name: string | null;
  body: string;
  reply_to: string | null;
  mentions: string[];
  created_at: string;
};

export type DestinationKind = "portal" | "drive" | "email" | "in_person";
export type Destination = {
  id: string;
  user_id: string;
  module_id: string | null;
  kind: DestinationKind;
  label: string;
  target: string | null;
  instructions: string | null;
  created_at: string;
};

export type SubmissionStatus = "draft" | "scheduled" | "submitted" | "graded" | "cancelled";
export type Submission = {
  id: string;
  user_id: string;
  deadline_id: string | null;
  destination_id: string | null;
  title: string;
  file_ids: string[];
  note: string | null;
  status: SubmissionStatus;
  scheduled_for: string | null;
  remind_minutes: number;
  submitted_at: string | null;
  proof_url: string | null;
  grade: string | null;
  feedback: string | null;
  created_at: string;
  updated_at: string;
};

export type ChatMode = "chat" | "summarize" | "find" | "doubts" | "companion" | "journal";
export type ChatThread = {
  id: string;
  user_id: string;
  title: string;
  mode: ChatMode;
  context: Record<string, string> | null;
  created_at: string;
  updated_at: string;
};
export type Source = { type: "deadline" | "event" | "file" | "brief" | "journal" | "module" | "submission"; id: string; title: string; href?: string };
export type Message = {
  id: string;
  thread_id: string;
  user_id: string;
  role: "user" | "assistant";
  content: string;
  sources: Source[];
  created_at: string;
};

export type Connection = {
  id: string;
  user_id: string;
  provider: "google_calendar" | "ics" | "drive" | "email" | "moodle" | "canvas" | "other";
  label: string | null;
  status: "connected" | "error" | "disconnected";
  url: string | null;
  last_synced_at: string | null;
  created_at: string;
};

export type DetectedItem = {
  id: string;
  title: string;
  date: string;          // YYYY-MM-DD
  time: string | null;   // HH:MM
  kind: "deadline" | "class" | "exam" | "event";
  module: string | null;
  confidence: number;    // 0..1
  accepted: boolean;
  snippet?: string;
};
export type Import = {
  id: string;
  user_id: string;
  source_name: string;
  source_kind: "text" | "file" | "ics" | "link";
  raw_text: string | null;
  detected: DetectedItem[];
  status: "review" | "done" | "discarded";
  created_at: string;
};
