import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

/**
 * Contrasto WCAG AA del tema WellUp sulle pagine principali, con axe. Il logo è escluso:
 * per i logotipi WCAG 1.4.3 non chiede un contrasto minimo ("UP" è lime).
 */
async function expectContrast(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("main#contenuto")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .exclude("[data-brand-logo]")
    .analyze();
  const issues = results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary}`),
  );
  expect(issues, path).toEqual([]);
}

test("login", async ({ page }) => {
  await expectContrast(page, "/login");
});

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`area cliente su ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await login(page, E2E_USERS.poster.email);
    await expect(page).toHaveURL(/\/app\/bacheca$/);
    for (const path of ["/app/bacheca", "/app/video", "/app/chat", "/app/profilo"]) {
      await expectContrast(page, path);
    }
  });
}

test("area admin su desktop", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  for (const path of [
    "/admin/clienti",
    "/admin/bacheca",
    "/admin/video",
    "/admin/chat",
    "/admin/team",
    "/admin/temi",
    "/admin/impostazioni",
  ]) {
    await expectContrast(page, path);
  }
});
