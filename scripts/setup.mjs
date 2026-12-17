#!/usr/bin/env node
/**
 * One-time local setup against YOUR OWN Supabase project.
 *
 *   1. Put two values in .env.local (copy .env.example first):
 *        SUPABASE_ACCESS_TOKEN=sbp_...   (supabase.com → Account → Access Tokens)
 *        SUPABASE_PROJECT_REF=abcd...    (Project Settings → General → Project ID)
 *      and optionally GEMINI_API_KEY (aistudio.google.com → Get API key).
 *   2. npm run setup
 *
 * It fetches the project's API keys, runs every migration in supabase/migrations,
 * allows http://localhost:3000 as an auth redirect, and creates a fake test student
 * for the Playwright tests. It writes results into .env.local and never prints a secret.
 * Safe to run again.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const ENV = path.join(ROOT, ".env.local");
const API = "https://api.supabase.com/v1";

const fail = (msg) => {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
};
const ok = (msg) => console.log(`✓ ${msg}`);

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) fail(`Node ${process.versions.node} is too old. Install Node 20 or newer (nodejs.org), then run npm run setup again.`);

if (!fs.existsSync(ENV)) {
  fs.copyFileSync(path.join(ROOT, ".env.example"), ENV);
  fail("Created .env.local from .env.example. Fill in SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF in it, then run npm run setup again.");
}

const lines = fs.readFileSync(ENV, "utf8").split(/\r?\n/);
const env = {};
for (const l of lines) {
  const i = l.indexOf("=");
  if (i > 0 && !l.trimStart().startsWith("#")) env[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^"|"$/g, "");
}
function setEnv(key, value) {
  env[key] = value;
  const idx = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (idx >= 0) lines[idx] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
  fs.writeFileSync(ENV, lines.join("\n").replace(/\n*$/, "\n"));
}

const token = env.SUPABASE_ACCESS_TOKEN;
let ref = env.SUPABASE_PROJECT_REF || (env.NEXT_PUBLIC_SUPABASE_URL || "").match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
if (!token) fail("SUPABASE_ACCESS_TOKEN is empty in .env.local. Create one at supabase.com → Account → Access Tokens and paste it there.");
if (!ref) fail("SUPABASE_PROJECT_REF is empty in .env.local. Copy the Project ID from your Supabase project → Project Settings → General.");

async function api(method, p, body) {
  const res = await fetch(`${API}${p}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (res.status === 401) fail("Supabase rejected the access token. Create a new one (Account → Access Tokens) and paste it into .env.local.");
  if (res.status === 404) fail(`Supabase can't find project "${ref}". Check SUPABASE_PROJECT_REF (Project Settings → General → Project ID).`);
  if (!res.ok) fail(`Supabase ${method} ${p} failed (${res.status}): ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

// 1. Project is up
const project = await api("GET", `/projects/${ref}`);
if (project.status !== "ACTIVE_HEALTHY") fail(`Project status is ${project.status}. Wait until the Supabase dashboard shows it as ready (new projects take ~2 minutes), then run again.`);
ok(`Project "${project.name}" is ready`);

// 2. Keys → .env.local
const keys = await api("GET", `/projects/${ref}/api-keys?reveal=true`);
const pick = (...names) => keys.find((k) => names.includes(k.name) || names.includes(k.type))?.api_key;
const anon = pick("anon") || pick("publishable");
const service = pick("service_role") || pick("secret");
if (!anon || !service) fail("Couldn't read the project's API keys. Make sure the access token belongs to the account that owns the project.");
setEnv("NEXT_PUBLIC_SUPABASE_URL", `https://${ref}.supabase.co`);
setEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", anon);
setEnv("SUPABASE_SERVICE_ROLE_KEY", service);
ok("API keys saved to .env.local");

// 3. Migrations, in order
const dir = path.join(ROOT, "supabase", "migrations");
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  await api("POST", `/projects/${ref}/database/query`, { query: fs.readFileSync(path.join(dir, f), "utf8") });
  ok(`Migration ${f}`);
}

// 4. Auth: allow localhost redirects (password reset / email links)
const auth = await api("GET", `/projects/${ref}/config/auth`);
const allow = (auth.uri_allow_list || "").split(",").map((s) => s.trim()).filter(Boolean);
if (!allow.includes("http://localhost:3000/**")) allow.push("http://localhost:3000/**");
await api("PATCH", `/projects/${ref}/config/auth`, {
  site_url: auth.site_url || "http://localhost:3000",
  uri_allow_list: allow.join(","),
});
ok("Auth redirect http://localhost:3000/** allowed");

// 5. Fake test student for Playwright (no real person's data)
const email = env.E2E_EMAIL || "test.student@okidesk.dev";
const password = env.E2E_PASSWORD || `Okidesk-${crypto.randomBytes(9).toString("base64url")}`;
const admin = (method, p, body) =>
  fetch(`https://${ref}.supabase.co/auth/v1/admin${p}`, {
    method,
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
const created = await admin("POST", "/users", { email, password, email_confirm: true, user_metadata: { name: "Test Student", app: "okidesk" } });
if (created.ok) ok(`Test student ${email} created`);
else if (/already|registered|exists/i.test(await created.text())) {
  if (!env.E2E_PASSWORD) {
    // Exists from an earlier run but we don't know its password: set a fresh one.
    const list = await (await admin("GET", "/users?per_page=1000")).json();
    const u = (list.users || []).find((x) => x.email?.toLowerCase() === email.toLowerCase());
    if (!u || !(await admin("PUT", `/users/${u.id}`, { password })).ok) fail(`Test student ${email} exists but its password couldn't be reset. Set E2E_PASSWORD in .env.local by hand.`);
  }
  ok(`Test student ${email} already exists`);
} else fail("Couldn't create the test student. Check that the service key in .env.local is right.");
setEnv("E2E_EMAIL", email);
setEnv("E2E_PASSWORD", password);

console.log(`
Done.${env.GEMINI_API_KEY ? "" : "\n! GEMINI_API_KEY is empty: the app works, but AI screens will say the assistant is unavailable."}
Next: npm run dev, then open http://localhost:3000
  · "Skip for now" on the welcome screen gives a guest account with a sample term.
  · Or log in as the test student (email/password are in .env.local).
`);
