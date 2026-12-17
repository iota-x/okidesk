# Okidesk

> **Want to change something?** Give your AI agent this repo link and tell it to follow [`AGENTS.md`](AGENTS.md). It makes the change on a branch and gives you a preview link to try; nothing to install. Live app: https://okidesk.vercel.app

A study desk for students: courses, calendar, deadlines and briefs, journals you can share, submission reminders, resources and an AI assistant that only answers from what you saved.

Built from Aaheli Banerjee's Figma prototype (file `PkhcygQxSHzdTVE3JgbXsD`, page "Screens"). The Figma file is the design system. Screen PNGs and an index are in `docs/figma/`.

## Stack

- Next.js 16 (App Router, `src/proxy.ts`), React 19, Tailwind v4 (tokens in `src/app/globals.css`)
- Supabase: auth, Postgres with row-level security, storage bucket `okidesk`. All tables are `oki_*`.
- AI: Gemini through the AI SDK, with a model fallback chain (`src/lib/ai/model.ts`)
- Tests: Vitest (unit) and Playwright (e2e)

## Run it

```bash
npm ci
cp .env.example .env.local   # add SUPABASE_ACCESS_TOKEN + SUPABASE_PROJECT_REF (+ GEMINI_API_KEY)
npm run setup                # keys, database, auth settings, test student
npm run dev                  # http://localhost:3000
```

Full walkthrough, including creating the free Supabase project: [`AGENTS.md`](AGENTS.md).

`.env.local` needs:

| Key | What |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Used for instant signup, guest accounts, guest upgrade and account deletion |
| `GEMINI_API_KEY` | AI features. Without it the app works, and AI screens say the assistant is unavailable |
| `E2E_EMAIL`, `E2E_PASSWORD` | Fake test student for Playwright |

`npm run setup` runs `supabase/migrations/*.sql` in order. They are safe to re-run.

## Checks

```bash
npm run typecheck
npm test            # vitest
npm run test:e2e    # playwright, needs the dev server
npm run lint
npm run build
```

`scripts/shot.mjs` takes logged-in screenshots into `docs/shots/` (`BASE=… DARK=1 node scripts/shot.mjs /home /calendar`).

## Rules the app keeps

- **It never pretends something was submitted.** Okidesk can't see your portal. It reminds you, gets your file ready and opens the destination. A submission is marked handed in only when you say so.
- **AI shows where every answer came from** (source chips), and never makes up a deadline. If something isn't saved, it says so and tells you where to add it.
- **Imports are reviewed.** Dates found in a syllabus, photo or calendar link are shown for you to check before anything is added.
- **Private journals stay private.** The AI reads them only if you switch that on. Journals shared to an email show up only after that person proves they own the address by opening a link we email them.

## Layout

```
src/app/(auth)        welcome, signup, login, forgot/reset password
src/app/(app)         home, courses, calendar (+ import, Google), briefs, journals,
                      submit, resources, search, ai, settings, profile, help, about
src/app/api           ai chat/summarize, submissions due, share target, dev seed (dev only)
src/components/ui     the kit: buttons, rows, chips, toggles, fields, modal, states
src/components/features/<area>
src/lib               supabase clients, data helpers, formatting, import parsers, ai
supabase/migrations   schema + RLS
docs/                 sources, Figma index, agent briefs, screenshots
```

Guests ("Skip for now") get a sample term with fake data and can turn it into a real account from Profile.
