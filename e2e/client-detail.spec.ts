import { expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_USERS } from "./users";

async function loginAsAdmin(page: Page) {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
}

/** Apre la scheda dall'elenco, passando dalla ricerca per email. */
async function openClient(page: Page, email: string, name: string) {
  await page.goto("/admin/clienti");
  await page.getByLabel("Cerca un cliente").fill(email);
  await expect(page).toHaveURL(/q=/);
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(page.getByRole("row")).toHaveCount(2); // intestazione + il cliente
  await row.getByRole("link", { name: `Apri la scheda di ${name}` }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

function confirmDialog(page: Page) {
  return page.getByRole("dialog");
}

test("elenco: filtri per stato con conteggio e per coach", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/clienti");

  const filters = page.getByRole("navigation", { name: "Filtra per stato del percorso" });
  await expect(filters.getByRole("link", { name: /^Tutti\W*\d+$/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await filters.getByRole("link", { name: /^In percorso\W*\d+$/ }).click();
  await expect(page).toHaveURL(/stato=in-percorso/);
  await expect(page.getByRole("row").filter({ hasText: E2E_USERS.detail.email })).toBeVisible();
  await expect(page.getByRole("cell", { name: "In attesa di attivazione" })).toHaveCount(0);

  // La coach dei test non segue nessun cliente.
  await page.getByLabel("Coach", { exact: true }).selectOption({ label: "Cora Test" });
  await expect(page).toHaveURL(/coach=/);
  await expect(page.getByRole("heading", { name: "Nessun cliente trovato" })).toBeVisible();
  await page.getByRole("link", { name: "Azzera i filtri" }).click();
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await expect(page.getByRole("row").filter({ hasText: E2E_USERS.detail.email })).toBeVisible();
});

test("scheda: dati, nota interna, fase e storico", async ({ page }) => {
  const { email, firstName } = E2E_USERS.detail;
  await loginAsAdmin(page);
  await openClient(page, email, `${firstName} Test`);
  await expect(page.getByText(/^Attivo dal /)).toBeVisible();

  // Dati del cliente: data di nascita.
  await page.getByRole("button", { name: "Modifica" }).click();
  const edit = page.getByRole("dialog", { name: "Modifica i dati del cliente" });
  await edit.getByLabel("Data di nascita").fill("1988-03-14");
  await edit.getByRole("button", { name: "Salva" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText(/^14 marzo 1988 \(\d+ anni\)$/)).toBeVisible();

  // Nota interna.
  await page
    .getByRole("textbox", { name: "Nota interna", exact: true })
    .fill("Percorso di 6 mesi, pagato fino a marzo.");
  await page.getByRole("button", { name: "Salva nota" }).click();
  await expect(page.getByText("Nota salvata.")).toBeVisible();

  // Fase: pausa, ripresa, conclusione.
  const phase = page.getByRole("region", { name: "Fase del percorso" });
  await phase.getByRole("button", { name: "Metti in pausa" }).click();
  await confirmDialog(page).getByRole("button", { name: "Metti in pausa" }).click();
  await expect(phase.getByText(/^In pausa dal /)).toBeVisible();

  await phase.getByRole("button", { name: "Riprendi" }).click();
  await confirmDialog(page).getByRole("button", { name: "Riprendi" }).click();
  await expect(phase.getByText(/^In percorso dal /)).toBeVisible();

  await phase.getByRole("button", { name: "Concludi percorso" }).click();
  await confirmDialog(page).getByRole("button", { name: "Concludi percorso" }).click();
  await expect(phase.getByText(/^Concluso dal /)).toBeVisible();
  await expect(phase.getByRole("button", { name: "Metti in pausa" })).toHaveCount(0);

  // Ogni azione è nello storico, con l'autore.
  const history = page.getByRole("region", { name: "Storico del percorso" });
  for (const title of [
    "Dati modificati: data di nascita",
    "Nota interna aggiornata",
    "Fase: In percorso → In pausa",
    "Fase: In pausa → In percorso",
    "Fase: In percorso → Concluso",
  ]) {
    await expect(history.getByRole("listitem").filter({ hasText: title })).toContainText(
      "Ada Test",
    );
  }

  // Dopo un ricaricamento i dati restano.
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Nota interna", exact: true })).toHaveValue(
    "Percorso di 6 mesi, pagato fino a marzo.",
  );
});

test("disattiva account: il cliente non entra più, poi si riattiva", async ({ page, browser }) => {
  const { email, firstName } = E2E_USERS.toggle;
  await loginAsAdmin(page);
  await openClient(page, email, `${firstName} Test`);

  const account = page.getByRole("region", { name: "Account" });
  await account.getByRole("button", { name: "Disattiva account" }).click();
  await confirmDialog(page).getByRole("button", { name: "Disattiva account" }).click();
  await expect(account.getByText("Disattivato", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Storico del percorso" }).getByText("Account disattivato"),
  ).toBeVisible();

  // Il cliente non ottiene una sessione (S-07).
  const clientContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  await login(clientPage, email, E2E_PASSWORD);
  await expect(clientPage).toHaveURL(/\/login/);
  await expect(clientPage.getByRole("alert").filter({ hasText: /disattivato/ })).toBeVisible();

  await account.getByRole("button", { name: "Riattiva account" }).click();
  await confirmDialog(page).getByRole("button", { name: "Riattiva account" }).click();
  await expect(account.getByText("Attivo", { exact: true })).toBeVisible();

  await login(clientPage, email, E2E_PASSWORD);
  await expect(clientPage).toHaveURL(/\/app$/);
  await clientContext.close();
});

test("solo l'admin cambia la coach di riferimento", async ({ page, browser }) => {
  const { email, firstName } = E2E_USERS.toggle;

  // La coach vede la scheda ma non il cambio coach.
  const coachContext = await browser.newContext();
  const coachPage = await coachContext.newPage();
  await login(coachPage, E2E_USERS.coach.email);
  await expect(coachPage).toHaveURL(/\/admin\/clienti$/);
  await openClient(coachPage, email, `${firstName} Test`);
  const coachCard = coachPage.getByRole("region", { name: "Coach di riferimento" });
  await expect(coachCard.getByText("Ada Test")).toBeVisible();
  await expect(coachCard.getByLabel("Cambia coach")).toHaveCount(0);
  await expect(
    coachCard.getByText("La coach di riferimento la cambia solo l'admin."),
  ).toBeVisible();
  await coachContext.close();

  // L'admin la cambia, e il cambio va nello storico.
  await loginAsAdmin(page);
  await openClient(page, email, `${firstName} Test`);
  const card = page.getByRole("region", { name: "Coach di riferimento" });
  await card.getByLabel("Cambia coach").selectOption({ label: "Cora Test" });
  await card.getByRole("button", { name: "Salva" }).click();
  await expect(card.getByText(/^Coach · dal /)).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Storico del percorso" })
      .getByText("Coach di riferimento: Cora Test"),
  ).toBeVisible();
});

test("nuovo link a un cliente attivo: sceglie una nuova password ed entra", async ({
  page,
  context,
  browser,
}) => {
  const { email, firstName } = E2E_USERS.newPassword;
  await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }),
  );
  await loginAsAdmin(page);
  await openClient(page, email, `${firstName} Test`);

  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Invia nuovo link su WhatsApp" }).click();
  const popup = await popupPromise;
  await popup.waitForURL(/wa\.me/);
  const message = new URL(popup.url()).searchParams.get("text") ?? "";
  const link = new URL(message.split(": ").at(-1)!);
  await popup.close();

  const clientContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  await clientPage.goto(link.pathname);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(
    "Scegli una nuova password",
  );
  const newPassword = "una-password-nuova-1";
  await clientPage.getByLabel("Nuova password").fill(newPassword);
  await clientPage.getByLabel("Ripeti la password").fill(newPassword);
  await clientPage.getByRole("button", { name: "Salva ed entra" }).click();
  await expect(clientPage).toHaveURL(/\/app$/);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(`Ciao, ${firstName}!`);

  // Il link vale una volta sola.
  await clientPage.goto(link.pathname);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
  await clientContext.close();

  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Storico del percorso" })
      .getByText("Nuova password scelta dal link"),
  ).toBeVisible();
});

test("lo staff cambia l'email di un cliente con account: entra con quella nuova", async ({
  page,
  browser,
}) => {
  const { email, firstName } = E2E_USERS.emailChange;
  // Nel dominio degli inviti: global-setup ripulisce l'account al giro successivo.
  const newEmail = `elena@${E2E_INVITE_EMAIL_DOMAIN}`;
  await loginAsAdmin(page);
  await openClient(page, email, `${firstName} Test`);

  const details = page.getByRole("region", { name: "Dati del cliente" });
  await details.getByRole("button", { name: "Modifica" }).click();
  const edit = page.getByRole("dialog", { name: "Modifica i dati del cliente" });

  // Un'email già usata da un altro account viene rifiutata.
  await edit.getByLabel("Email").fill(E2E_USERS.admin.email);
  await edit.getByRole("button", { name: "Salva" }).click();
  await expect(edit.getByText("Questa email è già usata da un altro account.")).toBeVisible();

  await edit.getByLabel("Email").fill(newEmail);
  await edit.getByRole("button", { name: "Salva" }).click();
  await expect(edit).toBeHidden();
  await expect(details.getByText(newEmail)).toBeVisible();

  const clientContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  await login(clientPage, email);
  await expect(clientPage).toHaveURL(/\/login/);
  await login(clientPage, newEmail);
  await expect(clientPage).toHaveURL(/\/app$/);
  await clientContext.close();
});
