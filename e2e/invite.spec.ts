import path from "node:path";

import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");

function uniqueDigits(length: number): string {
  return String(Date.now()).slice(-length).padStart(length, "0");
}

test("dall'invito su WhatsApp alla Home del cliente", async ({ browser, page, context }) => {
  // WhatsApp non si apre davvero: basta leggere il link wa.me che l'app ha preparato.
  await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }),
  );

  const phoneDigits = uniqueDigits(7);
  const phone = `${E2E_PHONE_PREFIX}${phoneDigits}`;
  const email = `giulia.${phoneDigits}@${E2E_INVITE_EMAIL_DOMAIN}`;

  // 1. La coach (qui l'admin) apre la modale "Invita cliente" e compila i dati.
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/clienti");
  await page.getByRole("button", { name: "Invita cliente" }).click();
  const dialog = page.getByRole("dialog", { name: "Invita cliente" });
  await dialog.getByLabel("Nome", { exact: true }).fill("Giulia");
  await dialog.getByLabel("Cognome").fill("Bianchi");
  await dialog.getByLabel("Cellulare").fill(`399 ${phoneDigits}`);
  await dialog.getByLabel("Email").fill(email.toUpperCase());

  // 2. "Invita" crea il cliente e apre wa.me con il messaggio e il link personale.
  const popupPromise = page.waitForEvent("popup");
  await dialog.getByRole("button", { name: "Invita", exact: true }).click();
  const popup = await popupPromise;
  await popup.waitForURL(/wa\.me/);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: "Giulia Bianchi" })).toContainText(
    "Invito inviato",
  );
  const waUrl = new URL(popup.url());
  expect(waUrl.pathname).toBe(`/${phone.slice(1)}`);
  const message = waUrl.searchParams.get("text") ?? "";
  expect(message).toMatch(
    /^Ciao Giulia, ecco il tuo link personale per entrare in Coachframe: http\S+\/invito\/[\w-]{43}$/,
  );
  const inviteLink = new URL(message.split(": ").at(-1)!);
  await popup.close();

  // 3. Il cliente apre il link in un browser tutto suo.
  const clientContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  await clientPage.goto(inviteLink.pathname);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(
    "Ti diamo il benvenuto in Coachframe",
  );
  await expect(clientPage.getByLabel("Nome", { exact: true })).toHaveValue("Giulia");
  await expect(clientPage.getByLabel("Cognome")).toHaveValue("Bianchi");
  await expect(clientPage.getByRole("textbox", { name: "Email", exact: true })).toHaveValue(email);
  await expect(clientPage.getByLabel("Cellulare")).toHaveValue(
    `+39 399 ${phoneDigits.slice(0, 3)} ${phoneDigits.slice(3)}`,
  );

  await clientPage.locator('input[type="file"]').setInputFiles(AVATAR);
  await expect(clientPage.getByAltText("Anteprima dell'immagine del profilo")).toBeVisible();
  await clientPage.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await clientPage.getByLabel("Ripeti la password").fill(E2E_PASSWORD);
  await clientPage.getByRole("button", { name: "Attiva il mio account" }).click();

  // 4. Entra subito nella Home, con nome e foto.
  await expect(clientPage).toHaveURL(/\/app$/);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Ciao, Giulia!");
  const avatar = clientPage.locator("main img").first();
  await expect(avatar).toHaveAttribute("src", /\/storage\/v1\/object\/sign\/avatars\//);

  // 5. Il link non vale una seconda volta (N-03).
  await clientPage.goto(inviteLink.pathname);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
  await expect(clientPage.getByText("Chiedi alla tua coach un nuovo link.")).toBeVisible();
  await clientContext.close();

  // 6. Nell'elenco della coach il cliente ora è In percorso.
  await page.goto("/admin/clienti");
  const row = page.getByRole("row").filter({ hasText: "Giulia Bianchi" });
  await expect(row.getByText("In percorso")).toBeVisible();
  await expect(row.getByText(email)).toBeVisible();
});

test("la modale controlla i campi e si chiude con Chiudi o Esc", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/clienti");
  const dialog = page.getByRole("dialog", { name: "Invita cliente" });

  await page.getByRole("button", { name: "Invita cliente" }).click();
  await dialog.getByRole("button", { name: "Invita", exact: true }).click();
  await expect(dialog.getByText("Inserisci il cognome.")).toBeVisible();
  await expect(dialog.getByText("Inserisci l'email.")).toBeVisible();
  await dialog.getByLabel("Nome", { exact: true }).fill("Da scartare");
  await dialog.getByRole("button", { name: "Chiudi" }).last().click();
  await expect(dialog).toBeHidden();

  // Riaperta è vuota; Esc la chiude senza salvare.
  await page.getByRole("button", { name: "Invita cliente" }).click();
  await expect(dialog.getByLabel("Nome", { exact: true })).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Da scartare")).toHaveCount(0);
});

test("un link inventato mostra la stessa pagina di un link scaduto", async ({ page }) => {
  await page.goto(`/invito/${"x".repeat(43)}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
  await page.goto("/invito/abc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
});
