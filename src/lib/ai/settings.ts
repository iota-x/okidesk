// Student AI preferences. Stored in oki_profiles.ai_settings (jsonb). Safe to import from client code.
export type AiPrefs = {
  tone: "friendly" | "direct" | "coach";
  length: "short" | "detailed";
  use_calendar: boolean;
  use_submissions: boolean;
  use_files: boolean;
  use_shared_journals: boolean;
  use_private_journals: boolean;
  save_history: boolean;
};

export const DEFAULT_PREFS: AiPrefs = {
  tone: "friendly",
  length: "short",
  use_calendar: true,
  use_submissions: true,
  use_files: true,
  use_shared_journals: true,
  use_private_journals: false,
  save_history: true,
};

const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);

/** Fill in defaults; old rows only had use_files / use_journals / companion. */
export function normalizeSettings(raw: unknown): AiPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const D = DEFAULT_PREFS;
  return {
    tone: r.tone === "direct" || r.tone === "coach" || r.tone === "friendly" ? r.tone : D.tone,
    length: r.length === "detailed" || r.length === "short" ? r.length : D.length,
    use_calendar: bool(r.use_calendar, D.use_calendar),
    use_submissions: bool(r.use_submissions, D.use_submissions),
    use_files: bool(r.use_files, D.use_files),
    use_shared_journals: bool(r.use_shared_journals, D.use_shared_journals),
    use_private_journals: bool(r.use_private_journals, bool(r.use_journals, D.use_private_journals)),
    save_history: bool(r.save_history, D.save_history),
  };
}
