import { test, expect } from "@playwright/test";
import { login } from "./helpers";

const ROUTES = [
  "/home", "/calendar", "/calendar/import", "/calendar/connect-google", "/journals", "/journals/new",
  "/submit", "/submit/history", "/submit/new", "/resources", "/resources/new", "/resources/save",
  "/search?q=essay", "/ai", "/ai/settings", "/ai/summarize", "/ai/find", "/ai/doubts",
  "/settings", "/settings/connections", "/profile", "/help", "/about", "/terms",
];

test("every main screen loads without errors", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource.*40[14]/i.test(m.text())) errors.push(`${page.url()}: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  await login(page);
  for (const r of ROUTES) {
    const res = await page.goto(r, { waitUntil: "domcontentloaded" });
    expect(res?.status(), r).toBeLessThan(400);
    await expect(page.locator("h1").first(), r).toBeVisible();
    await expect(page.getByText(/something went wrong|application error/i), r).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
