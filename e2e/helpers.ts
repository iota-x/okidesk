import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

export const env = Object.fromEntries(
  readFileSync(path.join(process.cwd(), ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);

export async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", env.E2E_EMAIL);
  await page.fill("#password", env.E2E_PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL(/\/home/);
}
