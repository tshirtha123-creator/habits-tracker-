import { defineConfig } from "@playwright/test";
process.loadEnvFile(".env.local");
if (!process.env.DATABASE_SCHEMA?.startsWith("growth_test_"))
  throw Error("Use an isolated growth_test_ schema");
export default defineConfig({
  testDir: "./tests/growth-browser",
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:3010",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  reporter: "list",
});
