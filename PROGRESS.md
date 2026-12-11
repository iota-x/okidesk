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

## Built (Phases 2–7, all screens)
| Agent | Model | Area | Checked by lead against Figma |
|---|---|---|---|
| A | Sonnet | Home, course page, calendar, events, deadlines, briefs | yes |
| B | Sonnet | Import + review, Google Calendar (iCal link), resources (reworked to Figma 18), upload, share target/PWA, search | yes |
| C / C2 | Sonnet | Journals list + sharing; canvas editor (Figma 08) + collaborator chat (Figma 23) | yes |
| D | Sonnet | Submissions 10–17, history, reminder card (Figma 17) | yes |
| E | Sonnet | AI chat, settings (reworked to Figma 22), summarize/plan, find, doubts, companion | yes |
| F | Sonnet | Profile, settings, connections, help, about, terms, delete account | yes |

## Phase 8 (lead)
- Security: RLS on all 15 `oki_*` tables (checked live). API routes check the session. Admin key only in signup, guest, guest upgrade, delete account. Calendar-link fetch is https-only, blocks private IPs, re-checks redirects.
- Fixed in review: instant-signup accounts carry `app_metadata.oki_unverified` and can't see journals shared to their email until they open an emailed link (migration 0003, tested live). Editors can't change a journal's owner/visibility (trigger, tested). Guest detection no longer trusts user-writable metadata. Signup rejects the guest domain.
- Seed bug: supabase-js array inserts null out missing keys, so the files batch failed silently. Now `defaultToNull: false`.
- Checks: tsc clean, vitest 97/97, Playwright 5/5 (incl. 24-screen smoke), `next build` clean.

## Open questions for the user / Aaheli
- Real contact email for Terms/Help (placeholder `hello@okidesk.app`).
- Want a dedicated Supabase project later? Then migrate `oki_*` tables + bucket.
- Google sign-in / Google Calendar OAuth need a Google Cloud project (user's approval).

## Figma vs rules notes
- Sign-up subtitle "Please enter your email id!" replaced with "It takes under a minute. No confirmation email needed." (plain copy rule).
- Figma icon slots are empty placeholders: filled with lucide icons (stroke 1.75) inside the same tiles.
- Figma "Illustration" placeholder on auth screens replaced with a small preview of real Okidesk rows.

## Status (2026-12-11)
- main pushed to github.com/iota-x/okidesk (private) and deployed on Vercel.
- Not built: Figma 22's "Improve AI with my chats" toggle (shown as an honest info row instead: Okidesk never trains on chats). Companion keeps its own layout rather than Figma 34's chip layout. Google Calendar OAuth (iCal link instead).
- Not tested end to end: Google Calendar sync with a real secret link, phone share sheet on a real install, email links on production (Supabase built-in email is rate-limited, ~2/hour, shared with Semwise).
