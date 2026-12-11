// Logged-out screenshots: node scripts/shot-public.mjs /welcome /signup
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const BASE = process.env.BASE || "http://localhost:3000";
const out = new URL("../docs/shots/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: process.env.DARK ? "dark" : "light" })).newPage();
const errors = [];
p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
for (const path of process.argv.slice(2)) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  const f = out + "public_" + path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") + (process.env.DARK ? "_dark" : "") + ".png";
  await p.screenshot({ path: f });
  console.log("saved", f);
}
if (errors.length) console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
await b.close();
