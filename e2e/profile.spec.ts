import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

test("dal profilo il cliente cambia nome e password ed esce", async ({ page }) => {
  const { email } = E2E_USERS.profile;
  await login(page, email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);

  await page
    .getByRole("button", { name: /Account di/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Profilo" }).click();
  await expect(page).toHaveURL(/\/app\/profilo$/);

  await page.getByLabel("Nome", { exact: true }).fill("Paolina");
  await page.getByRole("button", { name: "Salva nome e cognome" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Dati salvati." })).toBeVisible();

  const newPassword = "profilo-nuova-789";
  await page.getByLabel("Nuova password", { exact: true }).fill(newPassword);
  await page.getByLabel("Ripeti la nuova password").fill(newPassword);
  await page.getByRole("button", { name: "Cambia password" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Password cambiata." })).toBeVisible();

  await page.getByRole("button", { name: "Esci dall'account" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await login(page, email, newPassword);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bacheca");
});
