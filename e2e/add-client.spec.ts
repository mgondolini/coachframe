import { randomInt } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

/** Sette cifre casuali: i test girano in parallelo, l'ora non basta a distinguerli. */
function uniqueDigits(): string {
  return String(randomInt(0, 10_000_000)).padStart(7, "0");
}

async function openDialog(page: Page) {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/clienti");
  await page.getByRole("button", { name: "Aggiungi cliente" }).click();
  return page.getByRole("dialog", { name: "Aggiungi cliente" });
}

test("Aggiungi: il cliente compare in cima all'elenco come Da invitare", async ({ page }) => {
  const digits = uniqueDigits();
  const dialog = await openDialog(page);
  await dialog.getByLabel("Nome", { exact: true }).fill("Anna");
  await dialog.getByLabel("Cognome").fill(`Aggiunta${digits}`);
  // Spazi e trattini, senza prefisso: si salva come +39…
  await dialog.getByLabel("Cellulare").fill(`399-${digits.slice(0, 3)} ${digits.slice(3)}`);
  await dialog.getByRole("button", { name: "Aggiungi", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("Anna è tra i tuoi clienti, da invitare.")).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: `Anna Aggiunta${digits}` });
  await expect(row).toContainText("Da invitare");
  // La coach di riferimento è chi l'ha creato.
  // Chi lo crea diventa coach di riferimento per i temi che segue (l'admin: tutti).
  await expect(row.getByLabel(`${E2E_USERS.admin.firstName} Test · Marketing`)).toBeVisible();
  await expect(row.getByLabel(`${E2E_USERS.admin.firstName} Test · Vendite`)).toBeVisible();
  await expect(row.getByRole("button", { name: /Invia invito/ })).toBeVisible();
  // In cima: prima dei clienti creati prima di lui (altri test in parallelo possono
  // aggiungerne di più recenti, quindi non per forza la prima riga).
  const names = await page.getByRole("row").allInnerTexts();
  const position = names.findIndex((text) => text.includes(`Anna Aggiunta${digits}`));
  const older = names.findIndex((text) => text.includes("Bruno Test"));
  expect(position).toBeGreaterThan(0);
  expect(position).toBeLessThan(older);
});

test("Aggiungi e invita: stato Invito inviato e link wa.me verso il cliente", async ({
  page,
  context,
}) => {
  await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }),
  );
  const digits = uniqueDigits();
  const dialog = await openDialog(page);
  await dialog.getByLabel("Nome", { exact: true }).fill("Bea");
  await dialog.getByLabel("Cognome").fill(`Invitata${digits}`);
  await dialog.getByLabel("Cellulare").fill(`+39 399 ${digits}`);

  const popupPromise = page.waitForEvent("popup");
  await dialog.getByRole("button", { name: "Aggiungi e invita" }).click();
  const popup = await popupPromise;
  await popup.waitForURL(/wa\.me/);
  const waUrl = new URL(popup.url());
  expect(waUrl.pathname).toBe(`/${E2E_PHONE_PREFIX.slice(1)}${digits}`);
  expect(waUrl.searchParams.get("text") ?? "").toMatch(
    /^Ciao Bea, ecco il tuo link personale per entrare in .+: http\S+\/invito\/[\w-]{43}$/,
  );
  await popup.close();

  await expect(dialog).toBeHidden();
  const row = page.getByRole("row").filter({ hasText: `Bea Invitata${digits}` });
  await expect(row).toContainText("Invito inviato");
});

test("cellulare già usato: errore in cima, la modale resta aperta", async ({ page }) => {
  const dialog = await openDialog(page);
  await dialog.getByLabel("Nome", { exact: true }).fill("Doppia");
  await dialog.getByLabel("Cognome").fill("Copia");
  await dialog.getByLabel("Cellulare").fill(E2E_ACTIVE_CLIENTS.detail);
  await dialog.getByRole("button", { name: "Aggiungi", exact: true }).click();

  const alert = dialog.getByRole("alert");
  await expect(alert).toHaveText("Esiste già un cliente con questo cellulare.");
  await expect(dialog.getByLabel("Cognome")).toHaveValue("Copia");
  await expect(page.getByRole("row").filter({ hasText: "Doppia Copia" })).toHaveCount(0);
});

test("errori accanto ai campi, focus sul primo; Chiudi ed Esc chiedono conferma", async ({
  page,
}) => {
  const dialog = await openDialog(page);
  await dialog.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await expect(dialog.getByText("Inserisci il nome.")).toBeVisible();
  await expect(dialog.getByText("Inserisci il cognome.")).toBeVisible();
  await expect(dialog.getByLabel("Nome", { exact: true })).toBeFocused();

  // Senza dati Chiudi chiude subito.
  await dialog.getByRole("button", { name: "Chiudi", exact: true }).last().click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Aggiungi cliente" })).toBeFocused();

  // Con dati: conferma. "Continua a compilare" torna al modulo con i dati.
  await page.getByRole("button", { name: "Aggiungi cliente" }).click();
  await dialog.getByLabel("Nome", { exact: true }).fill("Da scartare");
  await dialog.getByLabel("Email (facoltativa)").fill("non-valida@");
  await dialog.getByRole("button", { name: "Aggiungi", exact: true }).click();
  await expect(dialog.getByText("Controlla l'email: sembra incompleta.")).toBeVisible();
  await page.keyboard.press("Escape");
  const confirm = page.getByRole("dialog", { name: "Chiudere senza salvare?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Continua a compilare" }).click();
  await expect(dialog.getByLabel("Nome", { exact: true })).toHaveValue("Da scartare");

  await dialog.getByRole("button", { name: "Chiudi", exact: true }).last().click();
  await confirm.getByRole("button", { name: "Chiudi senza salvare" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Aggiungi cliente" }).click();
  await expect(dialog.getByLabel("Nome", { exact: true })).toHaveValue("");
});
