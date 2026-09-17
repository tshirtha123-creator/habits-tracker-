import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { today, addDays } from "../../src/lib/dates";
const name = `Prepare HR Interview ${Date.now()}`;
test.beforeEach(async ({ request, context }) => {
  const r = await request.post("/api/auth", {
    data: { password: process.env.APP_PASSWORD },
  });
  expect(r.ok()).toBeTruthy();
  const browserLogin = await context.request.post("/api/auth", {
    data: { password: process.env.APP_PASSWORD },
  });
  expect(browserLogin.ok()).toBeTruthy();
});
test("activity builder, duration logging, history, rename, archive and restore", async ({
  page,
}) => {
  await page.goto("/manage");
  await page
    .getByRole("button", { name: "New activity", exact: false })
    .click();
  const form = page.getByRole("region", { name: "New activity", exact: true });
  await form.getByLabel("What do you want to track?").fill(name);
  await form.getByLabel("How should it be tracked?").selectOption("duration");
  await form.getByLabel("Minimum", { exact: true }).fill("60");
  await form.getByLabel("Target", { exact: true }).fill("120");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).not.toBeVisible();
  await expect(
    page.getByRole("heading", { name: `◉ ${name}`, exact: true }),
  ).toBeVisible();
  await page.goto("/today");
  const card = page.locator("section.panel").filter({
    has: page.getByRole("heading", { name: `◉ ${name}`, exact: true }),
  });
  await card.getByLabel("Minutes", { exact: true }).fill("120");
  await card.getByRole("button", { name: "Save progress" }).click();
  await expect(
    card.getByText("Target achieved", { exact: true }),
  ).toBeVisible();
  await page.goto("/history");
  await expect(
    page.getByRole("heading", { name: "History", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(`${today()} · ${name}`, { exact: true }),
  ).toBeVisible();
  await page.goto("/manage");
  const libraryCard = page.locator("section.panel").filter({
    has: page.getByRole("heading", { name: `◉ ${name}`, exact: true }),
  });
  await libraryCard.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("region", { name: "Edit activity", exact: true });
  await edit.getByLabel("What do you want to track?").fill(name + " renamed");
  await edit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(edit).not.toBeVisible();
  const renamed = page.locator("section.panel").filter({
    has: page.getByRole("heading", {
      name: `◉ ${name} renamed`,
      exact: true,
    }),
  });
  await renamed.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(renamed).not.toBeVisible();
  await page.getByLabel("Include archived").check();
  await renamed.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(
    renamed.getByRole("button", { name: "Archive", exact: true }),
  ).toBeVisible();
});
test("program, phase, goal, project and review builders", async ({ page }) => {
  const suffix = Date.now();
  await page.goto("/programs");
  await page.getByRole("button", { name: "New program", exact: false }).click();
  const form = page.getByRole("region", { name: "New program", exact: true });
  await form.getByLabel("Name", { exact: true }).fill("Career " + suffix);
  await form.getByLabel("End date (optional)").fill(addDays(today(), 30));
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).not.toBeVisible();
  const card = page.locator("section.panel").filter({
    has: page.getByRole("heading", {
      name: `◈ Career ${suffix}`,
      exact: true,
    }),
  });
  await card.getByRole("button", { name: "Open program" }).click();
  await page.getByRole("button", { name: "Add phase", exact: false }).click();
  const phase = page.getByRole("region", { name: "New phase", exact: true });
  await phase.getByLabel("Name", { exact: true }).fill("Foundation");
  await phase.getByRole("button", { name: "Save", exact: true }).click();
  await expect(phase).not.toBeVisible();
  await page.goto("/goals");
  await page.getByRole("button", { name: "New goal", exact: false }).click();
  const goal = page.getByRole("region", { name: "New goal", exact: true });
  await goal.getByLabel("Name", { exact: true }).fill("Savings " + suffix);
  await goal.getByLabel("Unit", { exact: true }).fill("MAD");
  await goal.getByLabel("Target value").fill("20000");
  await goal.getByRole("button", { name: "Save", exact: true }).click();
  await expect(goal).not.toBeVisible();
  const goalCard = page.locator("section.panel").filter({
    has: page.getByRole("heading", {
      name: "Savings " + suffix,
      exact: true,
    }),
  });
  await goalCard
    .getByRole("button", { name: "Log progress", exact: false })
    .click();
  const progress = page.getByRole("region", {
    name: "Log progress · Savings " + suffix,
  });
  await progress.getByLabel("Add MAD (negative for correction)").fill("5000");
  await progress.getByRole("button", { name: "Save", exact: true }).click();
  await expect(goalCard.getByText("5000", { exact: true })).toBeVisible();
  await page.goto("/projects");
  await page.getByRole("button", { name: "New project", exact: false }).click();
  const project = page.getByRole("region", {
    name: "New project",
    exact: true,
  });
  await project.getByLabel("Name", { exact: true }).fill("Website " + suffix);
  await project.getByRole("button", { name: "Save", exact: true }).click();
  await expect(project).not.toBeVisible();
  const projectCard = page.locator("section.panel").filter({
    has: page.getByRole("heading", {
      name: "Website " + suffix,
      exact: true,
    }),
  });
  await projectCard.getByRole("button", { name: "Open project" }).click();
  await page
    .getByRole("button", { name: "Milestone / task", exact: false })
    .click();
  const item = page.getByRole("region", { name: "New milestone / task" });
  await item.getByLabel("Name", { exact: true }).fill("Launch");
  await item.getByRole("button", { name: "Save", exact: true }).click();
  await expect(item).not.toBeVisible();
  await page.getByLabel("◆ Launch").check();
  await page.goto("/reviews");
  await page.getByRole("button", { name: "New review", exact: false }).click();
  const review = page.getByRole("region", { name: "Reflection", exact: true });
  await review
    .getByLabel("What went well?")
    .fill(`Built a sustainable routine ${suffix}`);
  await review.getByRole("button", { name: "Save", exact: true }).click();
  await expect(review).not.toBeVisible();
  await expect(
    page.getByText(`Built a sustainable routine ${suffix}`, { exact: true }),
  ).toBeVisible();
});
test("API rejects past rule edits, foreign references, future logs and overlap", async ({
  request,
}) => {
  const state = await (await request.get("/api/growth")).json();
  const a = state.activities.find((a: { name: string }) =>
    a.name.startsWith("Prepare HR Interview"),
  );
  expect(a).toBeTruthy();
  const r = state.rules.find(
    (r: { activityId: string }) => r.activityId === a.id,
  );
  let result = await request.post("/api/growth", {
    data: {
      type: "rule",
      rule: { ...r, id: randomUUID(), validFrom: today() },
    },
  });
  expect(result.status()).toBe(400);
  result = await request.post("/api/growth", {
    data: {
      type: "rule",
      rule: {
        ...r,
        id: randomUUID(),
        validFrom: addDays(today(), 1),
        startDate: addDays(today(), 1),
        target: 180,
      },
    },
  });
  expect(result.ok()).toBeTruthy();
  result = await request.post("/api/growth", {
    data: {
      type: "entry",
      entry: {
        id: randomUUID(),
        activityId: a.id,
        date: addDays(today(), 1),
        value: 0,
        minutes: 10,
        time: "",
        checked: [],
        notes: "",
        subtype: "",
      },
    },
  });
  expect(result.status()).toBe(400);
  result = await request.post("/api/growth", {
    data: { type: "activity", activity: { ...a, categoryId: randomUUID() } },
  });
  expect(result.status()).toBe(400);
  const after = await (await request.get("/api/growth")).json();
  expect(
    after.entries.find((e: { activityId: string }) => e.activityId === a.id)
      .rule.target,
  ).toBe(120);
  const p = state.programs.find((p: { legacy: boolean }) => !p.legacy);
  result = await request.post("/api/growth", {
    data: {
      type: "phase",
      value: {
        id: randomUUID(),
        programId: p.id,
        name: "Overlap",
        description: "",
        startDate: p.startDate,
        endDate: p.endDate,
      },
    },
  });
  expect(result.status()).toBe(400);
});
test("desktop and mobile navigation, after day 60 and screenshots", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of [
    "/",
    "/today",
    "/programs",
    "/goals",
    "/projects",
    "/analytics",
    "/reviews",
    "/history",
    "/manage",
    "/life-areas",
    "/templates",
    "/settings",
    "/challenge",
    "/eps",
    "/product",
  ]) {
    await page.goto(path);
    await expect(page.locator(".main")).toBeVisible();
    await expect(
      page.getByText("Growth storage unavailable", { exact: false }),
    ).toHaveCount(0);
  }
  await page.goto("/today");
  await page.getByLabel("Selected date").fill("2026-11-12");
  await expect(
    page.getByRole("heading", { name: "Make room for your next chapter" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/growth-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  await expect(page.locator(".bottom-nav")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "artifacts/growth-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
