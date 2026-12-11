import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("logged-out visitors land on Welcome", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
});

test("sign-up validates input and names the fix", async ({ page }) => {
  await page.goto("/signup");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
});

test("wrong password shows a helpful error", async ({ page }) => {
  await page.goto("/login");
  await page.fill("#email", "test.student@okidesk.dev");
  await page.fill("#password", "definitely-wrong");
  await page.click("button[type=submit]");
  await expect(page.getByText("Email or password is wrong")).toBeVisible();
});

test("test student can log in and sees the sidebar", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
});
