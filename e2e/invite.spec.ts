import path from "node:path";

import { expect, test } from "@playwright/test";

import { login, secretDb } from "./helpers";
import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");

function uniqueDigits(length: number): string {
  return String(Date.now()).slice(-length).padStart(length, "0");
}

test("dall'invito su WhatsApp alla bacheca del cliente", async ({ browser, page, context }) => {
  // WhatsApp non si apre davvero: basta leggere il link wa.me che l'app ha preparato.
  await context.route(/https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }),
  );

  const phoneDigits = uniqueDigits(7);
  const phone = `${E2E_PHONE_PREFIX}${phoneDigits}`;
  const email = `giulia.${phoneDigits}@${E2E_INVITE_EMAIL_DOMAIN}`;

  // 1. La coach (qui l'admin) apre la modale "Aggiungi cliente" e compila i dati.
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/clienti");
  await page.getByRole("button", { name: "Aggiungi cliente" }).click();
  const dialog = page.getByRole("dialog", { name: "Aggiungi cliente" });
  await dialog.getByLabel("Nome", { exact: true }).fill("Giulia");
  await dialog.getByLabel("Cognome").fill("Bianchi");
  await dialog.getByLabel("Cellulare").fill(`399 ${phoneDigits}`);
  await dialog.getByLabel("Email (facoltativa)").fill(email.toUpperCase());

  // 2. "Aggiungi e invita" crea il cliente e apre wa.me con il messaggio e il link personale.
  const popupPromise = page.waitForEvent("popup");
  await dialog.getByRole("button", { name: "Aggiungi e invita" }).click();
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
  // Senza il consenso all'informativa privacy non si registra (NF-05).
  await clientPage.getByRole("button", { name: "Attiva il mio account" }).click();
  await expect(
    clientPage.getByText("Per registrarti serve il consenso all'informativa privacy."),
  ).toBeVisible();
  const privacyLink = clientPage.getByRole("link", { name: /informativa privacy/ });
  await expect(privacyLink).toHaveAttribute("href", "/privacy");
  await expect(privacyLink).toHaveAttribute("target", "_blank");
  await clientPage.getByRole("checkbox", { name: /Ho letto l'informativa privacy/ }).check();
  await clientPage.getByRole("button", { name: "Attiva il mio account" }).click();

  // 4. Entra subito nella bacheca, con nome e foto nel menu dell'account.
  await expect(clientPage).toHaveURL(/\/app\/bacheca$/, { timeout: 15_000 });
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Bacheca");
  const account = clientPage.getByRole("button", { name: /Account di Giulia/ }).first();
  await expect(account).toBeVisible();
  const avatar = account.locator("img");
  await expect(avatar).toHaveAttribute("src", /\/storage\/v1\/object\/sign\/avatars\//);
  const { data: consent } = await secretDb()
    .from("profiles")
    .select("privacy_accepted_at")
    .eq("email", email)
    .single();
  expect(consent?.privacy_accepted_at).toBeTruthy();

  // 5. Il link non vale una seconda volta (N-03).
  await clientPage.goto(inviteLink.pathname);
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
  await expect(clientPage.getByText("Chiedi un nuovo link al team di coaching.")).toBeVisible();
  await clientContext.close();

  // 6. Nell'elenco della coach il cliente ora è In percorso.
  await page.goto("/admin/clienti");
  const row = page.getByRole("row").filter({ hasText: "Giulia Bianchi" });
  await expect(row.getByText("In percorso")).toBeVisible();
  await expect(row.getByText(email)).toBeVisible();
});

test("un link inventato mostra la stessa pagina di un link scaduto", async ({ page }) => {
  await page.goto(`/invito/${"x".repeat(43)}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
  await page.goto("/invito/abc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link non valido");
});
