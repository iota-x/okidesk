import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.BASE || "http://localhost:3000",
    viewport: { width: 1440, height: 900 },
    timezoneId: "Asia/Kolkata",
  },
});
