import { expect, test } from "@playwright/test";

// In CI i test girano sulla build di produzione (`next start`), in locale su `next dev`.
const isProductionServer = !!process.env.CI;

test("il catalogo UI esiste solo in sviluppo", async ({ page }) => {
  const response = await page.goto("/dev/ui");

  if (isProductionServer) {
    expect(response?.status()).toBe(404);
  } else {
    await expect(page.getByRole("heading", { level: 1, name: "Catalogo UI" })).toBeVisible();
  }
});
