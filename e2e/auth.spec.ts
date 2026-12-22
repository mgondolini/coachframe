import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_PASSWORD, E2E_USERS } from "./users";

test("chi non è loggato viene mandato al login, anche da /admin", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Accedi");
});

test("l'admin creato dallo script entra e vede l'area admin", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);

  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clienti");
  await expect(page.getByRole("link", { name: "Home" })).toHaveCount(0);

  // L'area admin non ha una home: /admin porta a Clienti.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/clienti$/);

  // Esce dal menu dell'account e torna al login.
  await page
    .getByRole("button", { name: /Account di/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Esci" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("il cliente entra nella bacheca e non può aprire /admin", async ({ page }) => {
  await login(page, E2E_USERS.client.email);

  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bacheca");
  // Niente Home nel menu; /app porta alla bacheca.
  await expect(page.getByRole("link", { name: "Home" })).toHaveCount(0);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app\/bacheca$/);

  // Scrivendo l'indirizzo a mano torna nella sua area.
  for (const path of ["/admin", "/admin/clienti"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app\/bacheca$/);
  }
});

test("dopo il login si torna alla pagina richiesta", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Email").fill(E2E_USERS.admin.email);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/clienti$/);
});

test("con la password sbagliata non entra", async ({ page }) => {
  await login(page, E2E_USERS.client.email, "password-sbagliata");
  await expect(
    page.getByRole("alert").filter({ hasText: "Email o password non corretti." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("un account disattivato non entra", async ({ page }) => {
  await login(page, E2E_USERS.disabled.email);
  await expect(
    page.getByRole("alert").filter({ hasText: "Questo account è disattivato" }),
  ).toBeVisible();
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});
