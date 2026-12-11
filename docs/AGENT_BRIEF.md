# Brief shared by every Okidesk build agent

You are building part of **Okidesk**, a desktop-first web app for university students: timetable, deadlines, briefs, files, journals, submissions and an AI assistant, all linked. The design is a Figma prototype; your job is to turn your screens into **working** screens backed by real stored data.

## Repo
`/Users/ankit_pandey/Desktop/projects/okidesk` — Next.js 16.5 App Router, TypeScript, Tailwind v4, Supabase. **Read `docs/nextjs16-notes.md` first** (params are Promises, proxy.ts not middleware, etc.).
- A dev server is already running at http://localhost:3000 (do NOT start another, do NOT run `next build`, do NOT kill it).
- Verify with: `npx tsc --noEmit` (whole project must stay clean) and `npx eslint <your folders>`.
- Screenshot your screens logged in as the fake test student: `node scripts/shot.mjs /home /calendar` → `docs/shots/*.png` (1440x900). `DARK=1` for dark mode, `FULL=1` for full page. It prints console errors. Look at your screenshots with the Read tool and compare with the Figma PNG.

## Design source
- Figma PNGs: `docs/figma/<name>__<node>.png` (index in `docs/figma/INDEX.md`). Figma file key `PkhcygQxSHzdTVE3JgbXsD`.
- For exact values you may call the Figma MCP tool `mcp__claude_ai_Figma__get_design_context` (load via ToolSearch `select:mcp__claude_ai_Figma__get_design_context`) with fileKey above, your node id, `sessionId: "0e95c669-d31c-416b-b91e-ba88767227a2"`, `skillNames: "resource:figma-design-to-code"`, `excludeScreenshot: true`. Its code is absolute-positioned reference only: translate to flex/grid layout. Never edit the Figma file.
- Layout grid (already handled by `src/app/(app)/layout.tsx`): sidebar 240px; content starts at x=288 (48px padding); two-column screens use two 540px columns with a 24px gap (`grid grid-cols-2 gap-6 max-w-[1104px]`); page title 28px bold; section labels 11px bold muted caps; rows are 60px pills.
- The Figma icon slots are empty mint circles/squares: fill them with a fitting **lucide-react** icon (strokeWidth 1.75) via `IconTile` / `Row icon=`. No other icon library, no emoji.
- If Figma and these rules disagree, keep the Figma value and add a line to your report.

## Use the kit — do not restyle raw elements
`src/components/ui/index.tsx`: `Button` (primary/secondary/outline/ghost/danger, `loading`), `ButtonLink`, `Row` (the 60px Card/Row, `href`/`onClick`, `meta`, `badge`, `trailing`, `tone`), `IconTile`, `CountBadge`, `StatusPill`, `Chip`, `Segmented`, `Toggle`, `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `PageHeader` (title, `back`, `actions`), `SectionLabel`, `FloatingActions` (bottom-right buttons like "Continue"/"+ Import"), `EmptyState`, `ErrorState`, `SkeletonRows`, `Modal` (centered card over dimmed backdrop, Figma 19 style), `cx`.
`src/components/app/toast.tsx`: `useToast()` → `show({kind:"success"|"error"|"info", text, action?})` for feedback + undo.
Colours only via tokens: `bg-surface text-ink text-muted border-line bg-tint bg-tint-2 bg-accent border-accent-line text-accent-ink border-accent-strong bg-danger-tint text-danger bg-warn-tint text-warn bg-primary-grad bg-secondary-grad`. Never hard-code hex. Dark mode must work automatically.

## Data
- Schema: `supabase/migrations/0001_okidesk_schema.sql`; TS row types: `src/lib/types.ts`. Tables are `oki_*`. RLS restricts every row to the signed-in student, so always use the session client.
- Server components: `const { supabase, user } = await requireUser()` from `@/lib/supabase/server`; `getProfile()`, `getModules()`, `moduleName()` from `@/lib/data`.
- Mutations: server actions in your own `actions.ts` (`"use server"`), using `createClient()` from `@/lib/supabase/server`, validating input, then `revalidatePath(...)`. Return `{ error }` with a message that names the problem and the fix; never throw raw errors to the UI.
- Dates: Vercel runs in UTC. Always format with helpers in `src/lib/format.ts` passing the student's tz from `await getTz()` (`@/lib/server-tz`) on the server, or browser default on the client. Convert form date+time to ISO with `localToISO(date, time, tz)`.
- Never use the service-role/admin client for student data. Never invent data: if something isn't stored, show an empty state with a next action.

## Behaviour rules (design-system blueprint)
- Navigation between screens is instant (no page fades). Only toggles/popovers animate; respect reduced motion (already global).
- Every control: default, hover, focus-visible, pressed, disabled, loading. 44px min touch targets.
- Every view: loading (`loading.tsx` with `SkeletonRows` or skeleton blocks), empty (with a next action), error (`ErrorState` naming problem + fix).
- Body text contrast ≥ 4.5:1 (tokens already satisfy this).
- Copy: plain, short, sentence case, no exclamation-mark hype, no emoji.
- Destructive actions confirm or offer undo.

## Ownership
Only create/edit files inside the folders your brief lists. You may READ anything. If you need a change in a shared file (`src/components/ui`, `src/lib/*` not yours, layouts, globals.css, schema), do NOT edit it: describe the exact change in your report. If you need a DB change, put the SQL in your report (do not run SQL).

## Report back (short)
1. Routes built and which Figma node each matches. 2. What works end to end with real data. 3. Anything not done / faked, and why. 4. Figma-vs-rules conflicts. 5. Requested shared-file or SQL changes. 6. Confirm `npx tsc --noEmit` is clean and list screenshots you checked.
