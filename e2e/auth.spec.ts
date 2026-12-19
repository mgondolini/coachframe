import { expect, type Page, test } from "@playwright/test";

import { E2E_PASSWORD, E2E_USERS } from "./users";

async function login(page: Page, email: string, password = E2E_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
}

test("chi non è loggato viene mandato al login, anche da /admin", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Accedi");
});

test("l'admin creato dallo script entra e vede l'area admin", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Ciao, ${E2E_USERS.admin.firstName}`,
  );
  await expect(page.getByRole("link", { name: "Home" })).toBeVisible();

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

test("il cliente entra nella sua Home e non può aprire /admin", async ({ page }) => {
  await login(page, E2E_USERS.client.email);

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Ciao, ${E2E_USERS.client.firstName}!`,
  );

  // Scrivendo l'indirizzo a mano torna nella sua area.
  for (const path of ["/admin", "/admin/clienti"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app$/);
  }
});

test("dopo il login si torna alla pagina richiesta", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Email").fill(E2E_USERS.admin.email);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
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
