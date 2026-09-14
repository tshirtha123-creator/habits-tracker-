import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { addDays, today } from "../../src/lib/dates";
import { scoreDay } from "../../src/lib/scoring";
import type { AppState } from "../../src/lib/types";

const password = readFileSync(".env.local", "utf8")
  .match(/^APP_PASSWORD=(.*)$/m)?.[1]
  ?.trim();
const start = "2026-07-17";
const dateFor = (day: number) => addDays(start, day - 1);
async function send(request: APIRequestContext, action: unknown) {
  const response = await request.post("/api/track", { data: action });
  expect(response.ok(), await response.text()).toBeTruthy();
}
async function selectDay(page: Page, day: number) {
  await page.goto("/calendar");
  await page
    .getByRole("button", {
      name: new RegExp(`^Day ${String(day).padStart(2, "0")} `),
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your daily check-in", exact: true }),
  ).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  const login = await page.request.post("/api/auth", { data: { password } });
  expect(login.ok()).toBeTruthy();
  const data: AppState = await (await page.request.get("/api/state")).json();
  // This suite must only run with DATABASE_SCHEMA=sixty_bonus_test.
  expect(
    data.settings.startDate,
    "Refusing writes to the personal challenge",
  ).toBe(start);
});

test("Phase 1 bonus controls save pages, time and sessions while missing EPS stays at 80%", async ({
  page,
}) => {
  const date = dateFor(5);
  await send(page.request, { type: "deleteDay", date });
  await send(page.request, {
    type: "day",
    date,
    patch: {
      prayers: [true, true, true, true, true],
      istighfar: 1000,
      selfControl: true,
      bedtime: "00:00",
      wakeTime: "07:00",
    },
  });
  await selectDay(page, 5);
  const bonus = page.locator(".bonus-panel");
  await expect(
    bonus.getByRole("button", { name: "Quick log Quran" }),
  ).toBeEnabled();
  await expect(page.locator(".core-completion")).toContainText("80% minimum");
  await bonus.getByLabel("Quran pages").fill("5");
  await bonus.getByLabel("Quran pages").press("Tab");
  await bonus.getByLabel("Digital product min").fill("120");
  await bonus.getByLabel("Digital product min").press("Tab");
  await bonus.getByRole("button", { name: "Log sport session" }).click();
  await page.getByLabel("Activity", { exact: true }).selectOption("Volleyball");
  await page.getByLabel("Duration (minutes)").fill("45");
  await page.getByLabel("Notes", { exact: true }).fill("Early activity test");
  await page
    .getByRole("button", { name: "Save activity", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator(".save-state")).toContainText("All changes saved", {
    timeout: 30000,
  });
  await page.reload();
  // Selected dates are intentionally held in memory; reopen after reload.
  await selectDay(page, 5);
  await expect(bonus.getByLabel("Quran pages")).toHaveValue("5");
  await expect(bonus.getByLabel("Digital product min")).toHaveValue("120");
  await expect(bonus).toContainText("Volleyball");
  await expect(page.locator(".core-completion")).toContainText("80% minimum");
  await expect(page.locator(".bonus-summary")).toContainText("3 activities");
  await expect(page.locator(".bonus-summary")).toContainText("2h 45m");
  await page.getByRole("button", { name: "Complete next video" }).click();
  await expect(page.locator(".core-completion")).toContainText("100% minimum");
  await expect(
    page.getByText("Foundation protected.", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/bonus-phase1-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await bonus.getByRole("button", { name: "Log coursera session" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Course name").fill("Early course");
  await page.getByLabel("Lesson / video completed").fill("Lesson 1");
  await page
    .getByRole("button", { name: "Save activity", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.screenshot({
    path: "artifacts/bonus-phase1-mobile.png",
    fullPage: true,
  });
});

test("phase transitions, optional Phase 3 work, historical matrix and all report pages", async ({
  page,
}) => {
  for (const day of [14, 15, 20, 35, 36, 50])
    await send(page.request, { type: "deleteDay", date: dateFor(day) });
  for (const day of [14, 15])
    await send(page.request, {
      type: "day",
      date: dateFor(day),
      patch: { quran: 2 },
    });
  for (const day of [20, 35, 36])
    await send(page.request, {
      type: "session",
      session: {
        id: randomUUID(),
        date: dateFor(day),
        type: "sport",
        name: "Running",
        module: "",
        task: "",
        minutes: 45,
        notes: "",
      },
    });
  await selectDay(page, 14);
  await expect(
    page.locator(".bonus-panel").getByLabel("Quran pages"),
  ).toBeVisible();
  await selectDay(page, 15);
  await expect(
    page.locator(".bonus-panel").getByLabel("Quran pages"),
  ).toHaveCount(0);
  await expect(page.getByLabel("Quran pages")).toHaveValue("2");
  await expect(page.locator(".core-completion")).toContainText("/ 8 required");
  await page.screenshot({
    path: "artifacts/bonus-phase2-desktop.png",
    fullPage: true,
  });
  await selectDay(page, 20);
  await expect(page.locator(".bonus-panel")).toContainText("Running");
  await page.locator('a[href="/projects"]').first().click();
  await expect(
    page.getByText(/Official weekly goals begin Day 36/),
  ).toHaveCount(2);
  await expect(page.getByText("Minimum:", { exact: false })).toHaveCount(0);
  await selectDay(page, 36);
  await expect(
    page
      .locator(".bonus-panel")
      .getByRole("button", { name: "Log sport session" }),
  ).toHaveCount(0);
  await expect(page.locator(".bonus-panel")).toContainText("Optional");
  await expect(page.locator(".weekly-quota").first()).toContainText(
    "Minimum: 1 / 2",
  );
  await page.screenshot({
    path: "artifacts/bonus-phase3-desktop.png",
    fullPage: true,
  });
  await selectDay(page, 50);
  await expect(page.locator(".bonus-panel")).toContainText("Web projects");
  await expect(page.locator(".bonus-panel")).toContainText("Accounting");
  const data: AppState = await (await page.request.get("/api/state")).json();
  expect(scoreDay(data, dateFor(5)).total).toBe(5);
  expect(scoreDay(data, dateFor(50)).total).toBe(8);
  await page.goto("/calendar");
  await expect(
    page.getByRole("button", { name: /Quran, Day 14,.*bonus completed/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Quran, Day 15,.*target/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Quran, Day 6,.*bonus empty/ }),
  ).toBeVisible();
  for (const url of [
    "/",
    "/eps",
    "/product",
    "/projects",
    "/analytics",
    "/phases",
    "/reviews",
    "/settings",
  ]) {
    await page.goto(url);
    await expect(page.locator("body")).not.toContainText("Application error");
    await expect(page.locator(".boot")).toHaveCount(0);
  }
  await page.goto("/analytics");
  await expect(page.getByText(/before activation/)).toHaveCount(2);
  await expect(
    page.getByRole("heading", { name: "Extra effort over the journey" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("API keeps snapshots and challenge date guards while accepting every early session type", async ({
  page,
}) => {
  const date = dateFor(8);
  await send(page.request, { type: "deleteDay", date });
  await send(page.request, {
    type: "day",
    date,
    patch: { quran: 4, product: 120 },
  });
  const original: AppState = await (
    await page.request.get("/api/state")
  ).json();
  await send(page.request, {
    type: "settings",
    settings: {
      ...original.settings,
      targets: { quran: { minimum: 2, target: 4, maximum: null } },
    },
  });
  await send(page.request, { type: "day", date, patch: { quran: 5 } });
  for (const type of ["sport", "coursera", "web", "accounting"])
    await send(page.request, {
      type: "session",
      session: {
        id: randomUUID(),
        date,
        type,
        name: "Early test",
        module: "Lesson",
        task: "Task",
        minutes: 30,
        notes: "Notes",
      },
    });
  const saved: AppState = await (await page.request.get("/api/state")).json();
  expect(saved.logs.find((l) => l.date === date)?.rules.quran?.target).toBe(2);
  expect(saved.sessions.filter((s) => s.date === date)).toHaveLength(4);
  expect(scoreDay(saved, date).total).toBe(5);
  await send(page.request, { type: "settings", settings: original.settings });
  for (const invalid of [
    addDays(start, -1),
    addDays(start, 60),
    addDays(today(), 1),
  ]) {
    const response = await page.request.post("/api/track", {
      data: { type: "day", date: invalid, patch: { quran: 1 } },
    });
    expect(response.status()).toBe(400);
  }
  await selectDay(page, 8);
  await page.locator('a[href="/product"]').first().click();
  await expect(
    page.getByText("Bonus · Activates Day 15", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Product minutes")).toBeEnabled();
  await page.getByLabel("Product minutes").fill("90");
  await page.getByLabel("Product minutes").press("Tab");
  await expect(page.locator(".save-state")).toContainText("All changes saved", {
    timeout: 30000,
  });
  await page.locator('a[href="/projects"]').first().click();
  await page.getByRole("button", { name: "Edit Early test" }).first().click();
  await page.getByLabel("Duration (minutes)").fill("40");
  await page
    .getByRole("button", { name: "Save activity", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
