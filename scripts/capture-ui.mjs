import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1040 },
});
const login = await context.request.post("http://127.0.0.1:3000/api/auth", {
  data: { password: process.env.APP_PASSWORD },
});
assert.equal(login.status(), 200);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await mkdir("artifacts", { recursive: true });
await page.goto("http://127.0.0.1:3000/");
await page
  .getByRole("heading", { name: "A little better, every day." })
  .waitFor();
await page.evaluate(() => document.fonts.ready);
await page.screenshot({
  path: "artifacts/dashboard-desktop.png",
  fullPage: true,
  animations: "disabled",
});
await page.screenshot({
  path: "artifacts/dashboard-desktop-viewport.png",
  animations: "disabled",
});
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({
  path: "artifacts/dashboard-mobile.png",
  fullPage: true,
  animations: "disabled",
});
await page.screenshot({
  path: "artifacts/dashboard-mobile-viewport.png",
  animations: "disabled",
});
for (const path of [
  "/",
  "/today",
  "/calendar",
  "/eps",
  "/product",
  "/projects",
  "/analytics",
  "/phases",
  "/reviews",
  "/settings",
]) {
  await page.goto("http://127.0.0.1:3000" + path);
  await page.locator(".page-heading h1").waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    `Mobile overflow: ${path}`,
  );
  if (path === "/today")
    assert.equal(
      await page
        .getByRole("checkbox", { name: "Fajr", exact: true })
        .isEnabled(),
      true,
      "Day 1 prayer control should be editable",
    );
}
assert.deepEqual(errors, []);
console.log(
  "All ten mobile routes fit the viewport. No browser runtime errors. Screenshots saved.",
);
await browser.close();
