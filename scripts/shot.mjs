// Usage: node scripts/shot.mjs /path [/path2 ...]  -> docs/shots/<path>.png (1440x900, logged in as the test student)
// Env: BASE (default http://localhost:3000), DARK=1 for dark mode, FULL=1 for full page.
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const BASE = process.env.BASE || "http://localhost:3000";
const out = new URL("../docs/shots/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const state = new URL("../.auth-state.json", import.meta.url).pathname;
const browser = await chromium.launch();
async function login() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + "/login");
  await p.fill("#email", env.E2E_EMAIL);
  await p.fill("#password", env.E2E_PASSWORD);
  await p.click("button[type=submit]");
  await p.waitForURL(/\/home/, { timeout: 30000 });
  await p.request.post(BASE + "/api/dev/seed");
  await ctx.storageState({ path: state });
  await ctx.close();
}
if (!existsSync(state) || process.env.RELOGIN) await login();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: state, colorScheme: process.env.DARK ? "dark" : "light", timezoneId: "Asia/Kolkata" });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
for (const path of process.argv.slice(2)) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  if (page.url().includes("/welcome") || page.url().includes("/login")) { console.log("NOT LOGGED IN, rerun with RELOGIN=1"); break; }
  const file = out + (path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "root") + (process.env.DARK ? "_dark" : "") + ".png";
  await page.screenshot({ path: file, fullPage: !!process.env.FULL });
  console.log("saved", file);
}
if (errors.length) console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
await browser.close();
