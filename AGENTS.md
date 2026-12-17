# Setting up Okidesk locally: instructions for an AI agent

You are helping a person (most likely Aaheli, who designed Okidesk) run this app on her own computer. She may not be a developer. Work through the steps below in order, do the technical parts yourself, and tell her in plain words what you need from her and why.

**What she ends up with:** Okidesk running at http://localhost:3000, on her own free Supabase project (database + login) and, optionally, her own free Gemini key for the AI features. Nothing is shared with the original developer's accounts. Nothing needs Vercel.

**Time:** about 15 minutes, most of it waiting for Supabase to create the project.

## Rules for you, the agent

- **She types her own passwords and keys.** Never ask her to paste a password, token or API key into the chat. Ask her to paste them into the `.env.local` file in her editor. If she pastes one into the chat anyway, write it into `.env.local` yourself and never repeat it back.
- **Never print secrets.** Don't `cat` `.env.local` or echo its values. To check a key is set, test whether it's non-empty.
- **Ask before:** installing software system-wide, creating accounts, or anything that costs money. Everything here is free; no step needs a payment method.
- **Never commit `.env.local`** (it's git-ignored; keep it that way). Don't push to the original repo. If she wants her own copy on GitHub, fork it.
- **Don't edit app code to get setup working.** If a step fails, read the error message (they name the fix), follow it, and check the Troubleshooting section. If you're still stuck, tell her exactly what failed.

## 1. Check the tools

Run `node -v` and `git --version`.

- **Node** must be **20.9 or newer** (22 LTS is ideal). If it's missing or older, ask her before installing:
  - macOS: `brew install node@22` if Homebrew exists, otherwise the LTS installer from https://nodejs.org
  - Windows: `winget install OpenJS.NodeJS.LTS`, then open a new terminal
  - Linux: her distro's package manager or https://nodejs.org
- **Git**: if it's missing, install it the same way (`brew install git` / `winget install Git.Git`), or download the repo as a ZIP from GitHub (Code → Download ZIP) and unzip it.

## 2. Get the code and install

```bash
git clone https://github.com/iota-x/okidesk.git
cd okidesk
npm ci
```

`npm ci` takes a minute or two. Warnings are fine; errors are not.

## 3. Supabase project (she does this in the browser, about 5 minutes)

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

## 4. Gemini key (optional, for the AI screens, 2 minutes)

The app works without it; the AI screens then say the assistant is unavailable. To turn AI on:

1. Go to https://aistudio.google.com/apikey and sign in with Google.
2. Click **Create API key**, then copy it.
3. Paste it into `.env.local` as `GEMINI_API_KEY=...` and save.

The free tier is enough. Google may use free-tier prompts to improve its models, so don't put anything sensitive in the AI chat.

## 5. Run the setup script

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

## 6. Start the app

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

## 7. Optional: run the checks

```bash
npm run typecheck
npm test                                   # unit tests
npx playwright install chromium            # one time, ~150 MB
npm run test:e2e                           # needs npm run dev running in another terminal
```

All should pass. The e2e tests log in as the fake test student created in step 5.

## Troubleshooting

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
