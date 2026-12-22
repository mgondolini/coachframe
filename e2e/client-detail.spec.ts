import { expect, type Page, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { login } from "./helpers";
import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_USERS } from "./users";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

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

  // Bice è di riferimento solo per un cliente in attesa: nessuno "In percorso".
  await page.getByLabel("Coach", { exact: true }).selectOption({ label: "Bice Test" });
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
  await expect(clientPage).toHaveURL(/\/app\/bacheca$/);
  await clientContext.close();
});

test("coach di riferimento per tema: solo l'admin li cambia, il filtro li trova tutti", async ({
  page,
  browser,
}) => {
  const { email, firstName } = E2E_USERS.toggle;
  const fullName = `${firstName} Test`;

  // Un coach non admin vede le righe per tema ma non le cambia, nemmeno dal database.
  const coachContext = await browser.newContext();
  const coachPage = await coachContext.newPage();
  await login(coachPage, E2E_USERS.coach.email);
  await expect(coachPage).toHaveURL(/\/admin\/clienti$/);
  await openClient(coachPage, email, fullName);
  const coachCard = coachPage.getByRole("region", { name: "Coach di riferimento" });
  await expect(coachCard.getByRole("listitem")).toHaveCount(2);
  await expect(coachCard.getByRole("button", { name: /Cambia|Togli|Aggiungi tema/ })).toHaveCount(
    0,
  );
  await expect(
    coachCard.getByText("Solo l'admin sceglie coach di riferimento per ogni tema."),
  ).toBeVisible();
  await coachContext.close();

  const anon = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await anon.auth.signInWithPassword({ email: E2E_USERS.coach.email, password: E2E_PASSWORD });
  const { data: target } = await anon.from("clients").select("id").eq("email", email).single();
  const { data: topic } = await anon.from("topics").select("id").eq("name", "Vendite").single();
  const { data: me } = await anon.auth.getUser();
  const { error } = await anon.rpc("set_client_coach", {
    p_client_id: target!.id,
    p_topic_id: topic!.id,
    p_coach_id: me.user!.id,
  });
  expect(error?.code).toBe("42501");

  // L'admin: Marketing resta ad Ada, Vendite passa a Cora. Due righe e due voci nello storico.
  await loginAsAdmin(page);
  await openClient(page, email, fullName);
  const card = page.getByRole("region", { name: "Coach di riferimento" });
  await card.getByRole("button", { name: "Cambia coach per Vendite" }).click();
  await card.getByLabel("Coach di riferimento per Vendite").selectOption({ label: "Cora Test" });
  await card.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("Coach di riferimento per Vendite: Cora Test.")).toBeVisible();
  const rows = card.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "Marketing" })).toContainText("Ada Test");
  await expect(rows.filter({ hasText: "Vendite" })).toContainText("Cora Test");
  const history = page.getByRole("region", { name: "Storico del percorso" });
  await expect(history.getByText("Coach di riferimento per Vendite: Cora Test")).toBeVisible();

  // Tolto Marketing, "Aggiungi tema" lo propone di nuovo con chi lo segue (Ada).
  await card.getByRole("button", { name: "Togli coach per Marketing" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Togli" }).click();
  await expect(rows).toHaveCount(1);
  await expect(history.getByText("Coach di riferimento per Marketing: nessuno")).toBeVisible();
  await card.getByRole("button", { name: "Aggiungi tema" }).click();
  await expect(card.getByLabel("Tema").locator("option:checked")).toHaveText("Marketing");
  // Proposto chi segue Marketing; si può scegliere chiunque del team.
  const coachSelect = card.getByLabel("Coach", { exact: true });
  await expect(coachSelect.locator("option:checked")).toHaveText(/ · segue Marketing$/);
  await coachSelect.selectOption({ label: "Ada Test · segue Marketing" });
  await card.getByRole("button", { name: "Assegna" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "Marketing" })).toContainText("Ada Test");

  // Il filtro per coach trova il cliente sia con Ada sia con Cora; "I miei clienti" con Ada.
  for (const coach of ["Cora Test", "Ada Test", "I miei clienti"]) {
    await page.goto("/admin/clienti");
    await page.getByLabel("Coach", { exact: true }).selectOption({ label: coach });
    await expect(page.getByRole("row").filter({ hasText: fullName })).toBeVisible();
  }
  await page.getByLabel("Coach", { exact: true }).selectOption({ label: "Cora Test" });
  await expect(page.getByRole("row").filter({ hasText: E2E_USERS.detail.email })).toHaveCount(0);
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
  await expect(clientPage).toHaveURL(/\/app\/bacheca$/);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Bacheca");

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
  await expect(clientPage).toHaveURL(/\/app\/bacheca$/);
  await clientContext.close();
});
