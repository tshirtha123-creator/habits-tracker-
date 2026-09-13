import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const env = readFileSync(".env.local", "utf8");
const password = env.match(/^APP_PASSWORD=(.*)$/m)?.[1]?.trim();
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Workspace password").fill(password!);
  await page.getByRole("button", { name: "Enter workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "A little better, every day." }),
  ).toBeVisible();
});
test("Neon-backed workspace loads real zero progress and every page", async ({
  page,
}) => {
  await expect(page.getByText("Day 01 of your next chapter")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Quick log Salat" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("heading", { name: "Every small action adds up." }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/dashboard-desktop.png",
    fullPage: true,
  });
  for (const [url, title] of [
    ["/today", "Show up for yourself."],
    ["/calendar", "Your journey, day by day."],
    ["/eps", "One lesson closer."],
    ["/product", "From idea to launched."],
    ["/projects", "Learn. Move. Make."],
    ["/analytics", "See how far you’ve come."],
    ["/phases", "A plan that grows with you."],
    ["/reviews", "Pause. Reflect. Move forward."],
    ["/settings", "Make this space yours."],
  ]) {
    await page.goto(url);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Application error");
  }
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Make this space yours." }),
  ).toBeVisible();
});
test("calendar previews phase transitions without enabling future writes", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByRole("button", { name: /^Day 15/ }).click();
  await expect(
    page.getByRole("heading", { name: "Show up for yourself." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Quick log Quran" }),
  ).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Fajr" })).toBeDisabled();
  await expect(page.getByText(/Previewing Day 15/)).toBeVisible();
});
test("settings autosafe persistence, light theme, and restore", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Appearance").selectOption("light");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(
    page.getByRole("button", { name: "Settings saved" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Appearance")).toHaveValue("light");
  await page.getByLabel("Appearance").selectOption("dark");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(
    page.getByRole("button", { name: "Settings saved" }),
  ).toBeVisible();
});
test("mobile layout, navigation, and horizontal matrix", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "A little better, every day." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/dashboard-mobile.png",
    fullPage: true,
  });
  await page
    .locator(".bottom-nav")
    .getByRole("link", { name: "Today" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Show up for yourself." }),
  ).toBeVisible();
  await page
    .locator(".bottom-nav")
    .getByRole("button", { name: "More" })
    .click();
  await expect(page.locator(".sidebar")).toHaveClass(/open/);
});
test("unauthorized access and future logging are rejected", async ({
  page,
  request,
}) => {
  const unauth = await request.get("/api/state");
  expect(unauth.status()).toBe(401);
  const result = await page.evaluate(async () => {
    const r = await fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "day",
        date: "2026-09-14",
        patch: { istighfar: 100 },
      }),
    });
    return { status: r.status, body: await r.json() };
  });
  expect(result.status).toBe(400);
  expect(result.body.error).toContain("Future days");
});
