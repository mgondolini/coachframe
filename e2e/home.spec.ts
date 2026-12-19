import { expect, test } from "@playwright/test";

test("la radice porta alla pagina di accesso, in italiano", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Accedi a Coachframe");
});
