import path from "node:path";

import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");

test("l'admin invita una coach, che si registra ed entra nell'area staff", async ({
  browser,
  page,
  context,
}) => {
  await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }),
  );
  const phoneDigits = String(Date.now()).slice(-7);
  const email = `marta.${phoneDigits}@${E2E_INVITE_EMAIL_DOMAIN}`;

  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.getByRole("link", { name: "Team" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Team");

  await page.getByRole("button", { name: "Invita coach" }).click();
  const dialog = page.getByRole("dialog", { name: "Invita coach" });
  await dialog.getByLabel("Nome", { exact: true }).fill("Marta");
  await dialog.getByLabel("Cognome").fill("Verdi");
  await dialog.getByLabel("Cellulare").fill(`399 ${phoneDigits}`);
  await dialog.getByLabel("Ruolo").selectOption("coach");

  const popupPromise = page.waitForEvent("popup");
  await dialog.getByRole("button", { name: "Invia invito su WhatsApp" }).click();
  const popup = await popupPromise;
  await popup.waitForURL(/wa\.me/);
  await expect(dialog).toBeHidden();
  const waUrl = new URL(popup.url());
  expect(waUrl.pathname).toBe(`/${E2E_PHONE_PREFIX.slice(1)}${phoneDigits}`);
  const message = waUrl.searchParams.get("text") ?? "";
  expect(message).toMatch(/^Ciao Marta, ecco il tuo link personale per entrare in .+: http\S+$/);
  const inviteLink = new URL(message.split(": ").at(-1)!);
  await popup.close();

  const inviteRow = page.getByRole("row").filter({ hasText: "Marta Verdi" });
  await expect(inviteRow).toContainText("Invito inviato");
  await expect(inviteRow.getByRole("button", { name: "Invia nuovo link" })).toBeVisible();

  // La coach si registra con gli stessi dati del profilo di un cliente.
  const coachContext = await browser.newContext();
  const coachPage = await coachContext.newPage();
  await coachPage.goto(inviteLink.pathname);
  await expect(coachPage.getByLabel("Nome", { exact: true })).toHaveValue("Marta");
  await coachPage.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await coachPage.locator('input[type="file"]').setInputFiles(AVATAR);
  await coachPage.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await coachPage.getByLabel("Ripeti la password").fill(E2E_PASSWORD);
  await coachPage.getByRole("checkbox", { name: /Ho letto l'informativa privacy/ }).check();
  await coachPage.getByRole("button", { name: "Attiva il mio account" }).click();
  await expect(coachPage).toHaveURL(/\/admin\/clienti$/, { timeout: 15_000 });
  // Una coach non vede Team e Impostazioni studio.
  await expect(coachPage.getByRole("link", { name: "Clienti" }).first()).toBeVisible();
  await expect(coachPage.getByRole("link", { name: "Team" })).toHaveCount(0);
  await coachContext.close();

  // Nel Team ora è attiva, con zero clienti.
  await page.reload();
  const memberRow = page.getByRole("row").filter({ hasText: email });
  await expect(memberRow).toContainText("Account attivo");
  await expect(memberRow).toContainText("Coach");
  await expect(memberRow).toContainText("Nessuno");
});

test("un coach ancora di riferimento non si disattiva; senza clienti sì, e si riattiva (ST-06)", async ({
  page,
}) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/team");

  const busy = page.getByRole("row").filter({ hasText: E2E_USERS.busyCoach.email });
  await expect(busy.getByRole("link", { name: "1 cliente" })).toHaveAttribute(
    "href",
    /\/admin\/clienti\?coach=/,
  );
  await expect(busy.getByRole("button", { name: "Disattiva" })).toBeDisabled();
  await expect(busy).toContainText(
    "Coach di riferimento per Bruno Test (Marketing e Vendite): riassegna prima i clienti.",
  );
  await expect(busy.getByRole("button", { name: "Elimina" })).toBeDisabled();

  const self = page.getByRole("row").filter({ hasText: E2E_USERS.admin.email });
  await expect(self.getByRole("button", { name: "Disattiva" })).toHaveCount(0);

  const free = page.getByRole("row").filter({ hasText: E2E_USERS.freeCoach.email });
  await free.getByRole("button", { name: "Disattiva" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Disattiva" }).click();
  await expect(free).toContainText("Account disattivato");
  await free.getByRole("button", { name: "Riattiva" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Riattiva" }).click();
  await expect(free).toContainText("Account attivo");
  await expect(free.getByRole("button", { name: "Disattiva" })).toBeEnabled();

  // Temi seguiti: l'admin sceglie Marketing per Lia, l'etichetta compare nella riga.
  await free.getByRole("button", { name: "Temi seguiti da Lia Test" }).click();
  const topics = page.getByRole("dialog", { name: "Temi seguiti da Lia Test" });
  await topics.getByRole("checkbox", { name: "Marketing" }).check();
  await topics.getByRole("button", { name: "Salva temi" }).click();
  await expect(page.getByText("Temi salvati.")).toBeVisible();
  await expect(free.getByRole("list", { name: "Temi seguiti" })).toHaveText("Marketing");
});

test("una coach non apre Team e Impostazioni studio", async ({ page }) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await expect(page.getByRole("link", { name: "Impostazioni studio" })).toHaveCount(0);
  await page.goto("/admin/team");
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/impostazioni");
  await expect(page).toHaveURL(/\/admin\/clienti$/);
});

test("un account Coach senza clienti si elimina; con clienti, admin e sé stessi no", async ({
  page,
}) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/team");

  const busy = page.getByRole("row").filter({ hasText: E2E_USERS.busyCoach.email });
  await expect(busy.getByRole("button", { name: "Elimina" })).toBeDisabled();
  const self = page.getByRole("row").filter({ hasText: E2E_USERS.admin.email });
  await expect(self.getByRole("button", { name: "Elimina" })).toHaveCount(0);

  const row = page.getByRole("row").filter({ hasText: E2E_USERS.deletableCoach.email });
  await row.getByRole("button", { name: "Elimina" }).click();
  const confirm = page.getByRole("dialog", { name: /^Eliminare Elsa/ });
  await expect(confirm).toContainText("Non si può annullare");
  await confirm.getByRole("button", { name: "Elimina" }).click();
  await expect(page.getByText("Account eliminato.")).toBeVisible();
  await expect(row).toHaveCount(0);

  // L'account non c'è più: non si entra.
  await page
    .getByRole("button", { name: /Account di/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Esci" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(E2E_USERS.deletableCoach.email);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Email o password non corretti." }),
  ).toBeVisible();
});
