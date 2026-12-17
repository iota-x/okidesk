# Okidesk: instructions for an AI agent

You are helping a person (most likely Aaheli, who designed Okidesk) work on this app. She is a designer, not a developer. Do the technical parts yourself and talk to her in plain words: what you changed, where to look, and what you need from her.

The app is live at **https://okidesk.vercel.app**. There are two ways to work on it:

- **A. Make a change and see it on a preview link** (the normal way). Nothing to install on her computer, no database or keys to set up. Use this unless she asks for B.
- **B. Run the whole app on her own computer** with her own free Supabase project. Only if she specifically wants that; it takes about 15 minutes and two accounts.

## Rules for you, the agent

- **Never push to `main`.** It is protected: every change goes on its own branch and into a pull request, and the repo owner approves it before it goes live. Don't try to merge your own pull request.
- **Never ask for, print or commit secrets.** For A you don't need any. For B she types her own keys into `.env.local` (never into the chat); don't `cat` it or echo values; it's git-ignored, keep it that way.
- **Previews use the live database.** Pull-request previews run against the same database as the live app. So: don't add or change files in `supabase/migrations/`, don't write code that deletes or bulk-edits data, don't touch `src/lib/supabase/admin.ts` or anything that uses the service-role key, and don't change auth or security rules. If her request needs any of that, explain it in plain words and leave it for the repo owner in the pull request description.
- **Keep changes small and on-design.** One request, one branch, one pull request. The Figma screens the app follows are in `docs/figma/` (`INDEX.md` maps them); match their spacing, colours and type. Use the existing UI kit in `src/components/ui/` and tokens in `src/app/globals.css` rather than new one-off styles.
- **Ask before** installing anything system-wide, creating accounts, or anything that costs money.
- **Never say something is live when it isn't.** A preview link is not the live app; it goes live only after the owner approves and merges.

## A. Make a change and show it on a preview link

1. **Get the code** (skip if your workspace already has it):
   ```bash
   git clone https://github.com/iota-x/okidesk.git && cd okidesk && npm ci
   ```
   Pushing needs her GitHub account (`Aaheli101`) to have accepted the collaborator invite at https://github.com/iota-x/okidesk/invitations. If a push is refused with "permission denied", ask her to accept it.
2. **Start a branch** named after the change:
   ```bash
   git checkout main && git pull && git checkout -b aaheli/<short-name>
   ```
3. **Make the change.** Read the screen's code first (pages are in `src/app/`, features in `src/components/features/`). If she describes it loosely ("make the cards friendlier"), say back what you'll do in one or two lines before editing.
4. **Check it** before pushing. Both must pass:
   ```bash
   npm run typecheck
   npm test
   ```
   These need no keys. If you change something visible and have a browser, a screenshot of `npm run dev` helps, but without keys the dev server can't log in, so the preview link (next step) is the real check.
5. **Commit, push and open a pull request:**
   ```bash
   git add -A && git commit -m "<what changed, in plain words>"
   git push -u origin aaheli/<short-name>
   gh pr create --fill        # or open the link git prints after the push
   ```
   In the description, say what changed, which screen, and anything the owner should look at.
6. **Get the preview link.** Vercel builds the branch in about 2 minutes and posts a comment on the pull request with a **Preview** link (also under the pull request's checks). Give her that link. It's a full working copy: she can log in, use "Skip for now", and try the AI. If the build fails, open the Vercel details link from the checks, fix the error, and push again to the same branch; the preview updates.
7. **More tweaks** to the same change: commit and push to the same branch. Same pull request, same preview link, updated.
8. **Going live:** tell her the change goes live when the repo owner approves and merges the pull request. Then it appears at https://okidesk.vercel.app within a few minutes.

If the preview link asks her to log in to Vercel, previews aren't public yet: tell her to ask the repo owner, and share the pull request link meanwhile.

## B. Run the whole app on her own computer

**What she ends up with:** Okidesk running at http://localhost:3000, on her own free Supabase project (database + login) and, optionally, her own free Gemini key for the AI features. Nothing is shared with the live app's accounts. Changes she wants to keep still go through a branch and pull request as in A.

**Time:** about 15 minutes, most of it waiting for Supabase to create the project. If a step fails, read the error (they name the fix) and check the troubleshooting table; don't edit app code to get setup working.

### B1. Check the tools

Run `node -v` and `git --version`.

- **Node** must be **20.9 or newer** (22 LTS is ideal). If it's missing or older, ask her before installing:
  - macOS: `brew install node@22` if Homebrew exists, otherwise the LTS installer from https://nodejs.org
  - Windows: `winget install OpenJS.NodeJS.LTS`, then open a new terminal
  - Linux: her distro's package manager or https://nodejs.org
- **Git**: if it's missing, install it the same way (`brew install git` / `winget install Git.Git`), or download the repo as a ZIP from GitHub (Code → Download ZIP) and unzip it.

### B2. Get the code and install

```bash
git clone https://github.com/iota-x/okidesk.git
cd okidesk
npm ci
```

`npm ci` takes a minute or two. Warnings are fine; errors are not.

### B3. Supabase project (she does this in the browser, about 5 minutes)

Tell her, step by step:

1. Go to https://supabase.com and sign up (free; "Continue with GitHub" is quickest).
2. Click **New project**:
   - Name: `okidesk`
   - Database password: anything strong. She doesn't need it again, but should save it in her password manager.
   - Region: the closest one, e.g. **Mumbai (ap-south-1)** in India.
   - Plan: **Free**.
3. Wait until the dashboard says the project is ready (1–2 minutes).
4. Copy the **Project ID**: Project Settings → General → Project ID. It's about 20 lowercase letters.
5. Create an **access token**: click her avatar (top right) → **Account preferences** → **Access Tokens** → **Generate new token**, name it `okidesk setup`, and copy it. It starts with `sbp_` and is shown only once.

Meanwhile, you create the env file:

```bash
cp .env.example .env.local        # Windows PowerShell: Copy-Item .env.example .env.local
```

Ask her to open `.env.local` in a text editor, paste the two values, and save:

```
SUPABASE_ACCESS_TOKEN=sbp_...
SUPABASE_PROJECT_REF=the-project-id
```

### B4. Gemini key (optional, for the AI screens, 2 minutes)

The app works without it; the AI screens then say the assistant is unavailable. To turn AI on:

1. Go to https://aistudio.google.com/apikey and sign in with Google.
2. Click **Create API key**, then copy it.
3. Paste it into `.env.local` as `GEMINI_API_KEY=...` and save.

The free tier is enough. Google may use free-tier prompts to improve its models, so don't put anything sensitive in the AI chat.

### B5. Run the setup script

```bash
npm run setup
```

It:
- checks the project is ready
- writes the Supabase URL and keys into `.env.local`
- creates all database tables, security rules and the file storage bucket
- allows `http://localhost:3000` for login email links
- creates a fake test student for the automated tests

Every line should start with ✓. If it stops with ✗, the message says what to fix; fix it and run `npm run setup` again (it's safe to re-run).

### B6. Start the app

```bash
npm run dev
```

Open http://localhost:3000. Then check:

1. **Welcome screen** appears.
2. **Skip for now** opens Home with a sample term: courses Design History, UX Studio and Research Methods, plus deadlines and journals. All the data is fake.
3. Click around: Calendar, Journals, Submit, Resources, AI Chat.
4. If she added a Gemini key: in **AI Chat**, ask "What's due this week?". It should answer within about 20 seconds and show source chips.
5. **Create account** also works and needs no confirmation email.

Leave `npm run dev` running while she uses the app. Stop it with Ctrl+C. Next time, `cd okidesk` and `npm run dev` is all she needs.

### B7. Optional: run the checks

```bash
npm run typecheck
npm test                                   # unit tests
npx playwright install chromium            # one time, ~150 MB
npm run test:e2e                           # needs npm run dev running in another terminal
```

All should pass. The e2e tests log in as the fake test student created in step B5.

### Troubleshooting (local setup)

| Problem | Fix |
| --- | --- |
| `npm ci` fails with an engine or syntax error | Node is too old. Install Node 22 LTS, open a new terminal, and run `npm ci` again. |
| `npm run setup`: "access token rejected" | The token was mistyped or deleted. Generate a new one and paste it into `.env.local`. |
| `npm run setup`: "status is COMING_UP" | The project is still starting. Wait a minute and re-run. |
| Port 3000 already in use | Stop the other app, or run `npm run dev -- -p 3001`. Everything works on 3001 except password-reset email links, which point to 3000. |
| Login works but pages show "couldn't load" | Run `npm run setup` again: a migration probably didn't apply. |
| AI says it's busy | Gemini's free tier is overloaded or out of quota for the minute. Wait and retry. |
| "Too many emails" on forgot password | Supabase's free email allows only a few per hour. Wait, or skip email flows locally. |
| Windows: `cp` not found | Use `Copy-Item .env.example .env.local` in PowerShell. |

## Where things are

See `README.md` for the stack and folder layout. The Figma screens the app was built from are in `docs/figma/` (with `INDEX.md`). `PROGRESS.md` lists what was built, what's different from Figma and why, and what's still open. `docs/build-history/` holds old build briefs; they are not instructions for you.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
