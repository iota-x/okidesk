# Okidesk — progress log

Resume here. Lead: Claude Opus 5.5 (plans, schema/RLS, auth, review). Build agents: Sonnet (screens), Haiku (lookups/digests).

## Decisions (made with the user, 2026-12-11)
- **Run end to end overnight** without phase stops; questions answered up front.
- **Repo** private `iota-x/okidesk`; **Vercel** project `okidesk` (team iota-xs-projects), git-connected: every push to `main` deploys.
- **Database**: shares the existing **Semwise** Supabase project (free plan had no slot). All Okidesk objects are `oki_*` + bucket `okidesk`; nothing of Semwise is modified. Side effects the user accepted: Okidesk sign-ups appear in Semwise's auth users and get an empty Semwise `profiles` row (Semwise trigger); the auth email quota is shared, so sign-up creates pre-confirmed accounts server-side (no confirmation email). Added Okidesk URLs to the auth redirect allow-list (Semwise entries kept).
- **AI**: Google Gemini with the user's existing key (not Claude — the user chose Gemini). Chain `gemini-3.5-flash` → `gemini-flash-lite-latest` → `gemini-flash-latest` with automatic fallback (free tier is often "high demand").
- **Design**: Figma file is the source of truth; Aaheli said use Figma, not the blueprint PDF. Survey: 3 respondents (early signals only) — see `docs/sources.md`.
- **Submissions are honest**: Okidesk never hands anything in. "Scheduled" = reminder + destination opened + files ready; status becomes *submitted* only when the student confirms.
- **Google Calendar**: no Google OAuth app exists, so "Connect Google Calendar" uses Google's *secret iCal address* (read-only, real data). "Continue with Google" sign-in shows an honest "not switched on yet" note.
- **"Skip for now"** on onboarding creates a private guest account with a fake sample term; Profile → email upgrades it to a real account.

## Done
- Phase 0: sources digested (`docs/sources.md`), 50 Figma screens + 6 components exported (`docs/figma/`), Next 16 notes (`docs/nextjs16-notes.md`).
- Phase 1: Next.js 16.5 + Tailwind 4 scaffold; tokens from Figma (`src/app/globals.css`, accents `src/lib/theme.ts`, dark mode); UI kit (`src/components/ui`); app shell + sidebar; auth (welcome/sign up/login/forgot/reset + guest); schema with RLS on every table (`supabase/migrations/0001_okidesk_schema.sql`, applied); seed data (`src/lib/seed.ts`); screenshot tooling (`scripts/shot.mjs`, `scripts/shot-public.mjs`).

## In progress (agents, parallel, disjoint folders)
| Agent | Model | Area |
|---|---|---|
| A | Sonnet | Home, course page, calendar month/agenda, events, deadlines, briefs |
| B | Sonnet | Import + review dates, Google Calendar (iCal), resources, upload, share target/PWA, search |
| C | Sonnet | Journals list/editor/sharing/comments |
| D | Sonnet | Submissions flow 10–17 + history + reminders |
| E | Sonnet | AI chat, summarize/plan, find, doubts, companion, settings, journal chat panel |
| F | Sonnet | Profile, settings, connections, help, about, terms, delete account |

## Open questions for the user / Aaheli
- Real contact email for Terms/Help (placeholder `hello@okidesk.app`).
- Want a dedicated Supabase project later? Then migrate `oki_*` tables + bucket.
- Google sign-in / Google Calendar OAuth need a Google Cloud project (user's approval).

## Figma vs rules notes
- Sign-up subtitle "Please enter your email id!" replaced with "It takes under a minute. No confirmation email needed." (plain copy rule).
- Figma icon slots are empty placeholders: filled with lucide icons (stroke 1.75) inside the same tiles.
- Figma "Illustration" placeholder on auth screens replaced with a small preview of real Okidesk rows.

## Status at usage-limit stop (2026-12-11)
- Agent F (account/settings) FINISHED: profile, settings (dark mode + 8 accents), connections, help, about, terms, delete account all work. It asks for server-usable icon props in the UI kit (it added `features/account/icon-ui.tsx` as a workaround).
- Agents A–E were STOPPED mid-work (usage limit). Their partial files are committed on branch `wip/agents`, NOT on main. Re-run each from its brief in this file's table plus `docs/AGENT_BRIEF.md`, starting from what is on disk.
- Not deployed yet: main has only the foundation. Vercel project + env vars + Supabase redirect list are ready; pushing a building main deploys it.
