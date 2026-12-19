import { expect, test } from "@playwright/test";

import { E2E_USERS, MAILPIT_URL } from "./users";

type MailpitList = { messages: { ID: string; To: { Address: string }[] }[] };

/** Ultimo link di recupero arrivato all'indirizzo, letto da Mailpit. */
async function findRecoveryLink(email: string): Promise<string | null> {
  const list = (await (await fetch(`${MAILPIT_URL}/api/v1/messages`)).json()) as MailpitList;
  const message = list.messages.find((m) => m.To.some((to) => to.Address === email));
  if (!message) return null;
  const detail = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${message.ID}`)).json()) as {
    HTML: string;
  };
  const href = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(detail.HTML)?.[1];
  return href ? href.replaceAll("&amp;", "&") : null;
}

test("recupero password: email, link e nuova password", async ({ page }) => {
  const { email, firstName } = E2E_USERS.recovery;
  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });

  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Password dimenticata?" })).toHaveAttribute(
    "href",
    "/recupera-password",
  );
  // goto aspetta che la pagina sia pronta: con il clic sul link il form potrebbe non esserlo ancora.
  await page.goto("/recupera-password");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByRole("button", { name: "Inviami il link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "riceverai un link" })).toBeVisible();

  let link: string | null = null;
  await expect
    .poll(async () => (link = await findRecoveryLink(email)), { timeout: 15_000 })
    .not.toBeNull();

  await page.goto(link!);
  await expect(page).toHaveURL(/\/reimposta-password$/);

  const newPassword = "nuova-password-456";
  await page.getByLabel("Nuova password", { exact: true }).fill(newPassword);
  await page.getByLabel("Ripeti la nuova password").fill(newPassword);
  await page.getByRole("button", { name: "Salva la password" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Ciao, ${firstName}!`);
});

test("un link di recupero non valido rimanda al login con un messaggio", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=sbagliato&type=recovery&next=/reimposta-password");
  await expect(page).toHaveURL(/\/login\?errore=link-non-valido$/);
  await expect(
    page.getByRole("alert").filter({ hasText: "Il link non è valido o è scaduto" }),
  ).toBeVisible();
});
