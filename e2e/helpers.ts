import type { Page } from "@playwright/test";

import { E2E_PASSWORD } from "./users";

/** Accesso dalla pagina di login. */
export async function login(page: Page, email: string, password = E2E_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
}
