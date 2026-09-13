import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const password = readFileSync(".env.local", "utf8")
  .match(/^APP_PASSWORD=(.*)$/m)?.[1]
  .trim();
test("active-day logging persists through reload, supports fast prayer toggles, and clears cleanly", async ({
  page,
}) => {
  await page.goto("/today");
  await page.getByLabel("Workspace password").fill(password!);
  await page.getByRole("button", { name: "Enter workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Show up for yourself." }),
  ).toBeVisible();
  // Prevent accidental use against the personal challenge.
  const data = await page.evaluate(async () => {
    const r = await fetch("/api/state");
    return r.json();
  });
  expect(data.settings.startDate).toBe("2026-08-03");
  for (const prayer of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"])
    await page.getByRole("checkbox", { name: prayer, exact: true }).click();
  await page.getByRole("button", { name: "Quick log Istighfar" }).click();
  await expect(page.locator(".save-state")).toContainText("All changes saved", {
    timeout: 30000,
  });
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Fajr", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("Istighfar times")).toHaveValue("100");
  await page.getByLabel("Istighfar times").fill("1000");
  await page.getByLabel("Istighfar times").press("Tab");
  await page.getByLabel("Bedtime", { exact: true }).fill("23:30");
  await page.getByLabel("Wake-up time", { exact: true }).fill("07:30");
  await page
    .getByRole("button", { name: "Successful day", exact: true })
    .click();
  await page.getByRole("button", { name: "Quick log Quran" }).click();
  await page.getByRole("button", { name: "Quick log Digital product" }).click();
  await page
    .getByRole("button", { name: "Complete next video", exact: true })
    .click();
  await expect(page.locator(".save-state")).toContainText("All changes saved", {
    timeout: 30000,
  });
  await page.reload();
  await expect(page.getByLabel("Istighfar times")).toHaveValue("1000");
  await expect(page.getByLabel("Quran pages")).toHaveValue("1");
  await expect(page.getByLabel("Digital product min")).toHaveValue("30");
  await page.screenshot({
    path: "artifacts/active-checkin-test.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Log project work" }).click();
  await page.getByLabel("Project name").fill("Browser test project");
  await page.getByLabel("Task completed").fill("Implemented a real feature");
  await page
    .getByRole("button", { name: "Save activity", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goto("/projects");
  await expect(
    page.getByText("Browser test project", { exact: true }),
  ).toBeVisible();
  await page.goto("/today");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Clear this day" }).click();
  await expect(page.locator(".save-state")).toContainText("All changes saved", {
    timeout: 30000,
  });
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Fajr", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await expect(page.getByLabel("Istighfar times")).toHaveValue("0");
});
