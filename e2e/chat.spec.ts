import { type Browser, expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

// Chat (C-01…C-03, S-05, ST-03): chat coach in tempo reale tra due browser, chat diretta
// riaperta, allegato, annunci in sola lettura per i clienti e chat diretta invisibile allo staff.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const texts = {
  hello: `Ciao Ada, una domanda sul listino ${run}`,
  reply: `Certo Gaia, dimmi pure ${run}`,
  direct: `Ciao Vera, ci sentiamo dopo? ${run}`,
  announcements: `E2E Annunci ${run}`,
  welcome: `Benvenuti negli annunci ${run}`,
};
let directUrl = "";

async function openAs(browser: Browser, email: string, area: RegExp): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, email);
  await expect(page).toHaveURL(area);
  return page;
}

function chatList(page: Page) {
  return page.getByRole("navigation", { name: "Conversazioni" });
}

test("chat coach e cliente: i messaggi arrivano nell'altro browser senza ricaricare", async ({
  browser,
}) => {
  const client = await openAs(browser, E2E_USERS.poster.email, /\/app\/bacheca$/);
  const coach = await openAs(browser, E2E_USERS.admin.email, /\/admin\/clienti$/);

  // La voce Chat è nel menu; l'elenco mostra il coach di riferimento con i temi.
  await client
    .getByRole("navigation", { name: "Menu principale" })
    .first()
    .getByRole("link", { name: "Chat" })
    .click();
  await expect(client.getByRole("heading", { level: 1, name: "Chat" })).toBeVisible();
  const coachChat = chatList(client).getByRole("link", { name: /Ada Test · .*Vendite/ });
  await expect(coachChat).toBeVisible();
  await coachChat.click();
  const clientConversation = client.getByRole("region", { name: "Conversazione con Ada Test" });
  await expect(clientConversation.getByText(/Coach di riferimento · /)).toBeVisible();

  await coach.goto("/admin/chat");
  await chatList(coach)
    .getByRole("link", { name: /Gaia Test/ })
    .click();
  const coachConversation = coach.getByRole("region", { name: "Conversazione con Gaia Test" });
  await expect(coachConversation.getByLabel("Messaggio")).toBeVisible();

  // La cliente scrive (Invio per inviare): il messaggio compare dall'altra parte.
  await clientConversation.getByLabel("Messaggio").fill(texts.hello);
  await clientConversation.getByLabel("Messaggio").press("Enter");
  await expect(clientConversation.getByText(texts.hello)).toBeVisible();
  await expect(clientConversation.getByLabel("Messaggio")).toHaveValue("");
  await expect(coachConversation.getByText(texts.hello)).toBeVisible({ timeout: 15_000 });

  // Il coach risponde: la risposta arriva alla cliente.
  await coachConversation.getByLabel("Messaggio").fill(texts.reply);
  await coachConversation.getByRole("button", { name: "Invia" }).click();
  await expect(coachConversation.getByText(texts.reply)).toBeVisible();
  await expect(clientConversation.getByText(texts.reply)).toBeVisible({ timeout: 15_000 });

  // L'elenco mostra l'ultimo messaggio.
  await expect(chatList(client).getByText(texts.reply)).toBeVisible({ timeout: 15_000 });

  await client.context().close();
  await coach.context().close();
});

test("nuova chat diretta: si riapre la stessa, con un allegato PDF", async ({ page }) => {
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto("/app/chat");
  await chatList(page).getByRole("link", { name: "Nuova chat" }).click();
  await expect(page.getByRole("heading", { name: "Nuova chat" })).toBeVisible();

  await page.getByRole("searchbox", { name: "Cerca per nome" }).fill("Vera");
  await page.getByRole("button", { name: "Scrivi a Vera Test" }).click();
  await expect(page).toHaveURL(/\/app\/chat\/[0-9a-f-]{36}$/);
  directUrl = new URL(page.url()).pathname;
  const conversation = page.getByRole("region", { name: "Conversazione con Vera Test" });
  await expect(conversation.getByText("Partecipante")).toBeVisible();

  // Allegato: un PDF caricato sul link firmato, poi il messaggio.
  await conversation.locator('input[type="file"]').setInputFiles({
    name: "listino.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF\n"),
  });
  await expect(
    conversation.getByRole("button", { name: "Togli l'allegato listino.pdf" }),
  ).toBeVisible();
  await conversation.getByLabel("Messaggio").fill(texts.direct);
  await conversation.getByRole("button", { name: "Invia" }).click();
  await expect(conversation.getByText(texts.direct)).toBeVisible();
  const attachment = conversation.getByRole("link", { name: /listino\.pdf/ });
  await expect(attachment).toBeVisible();
  await expect(attachment).toHaveAttribute(
    "href",
    /\/storage\/v1\/object\/sign\/chat-attachments\//,
  );

  // Un file troppo grande o di un altro tipo non si allega.
  await conversation.locator('input[type="file"]').setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("ciao"),
  });
  await expect(conversation.getByRole("alert")).toHaveText(/immagine .* o un PDF/);

  // "Nuova chat" con la stessa persona riapre quella che c'è già.
  await page.goto("/app/chat/nuova");
  await page.getByRole("searchbox", { name: "Cerca per nome" }).fill("Vera");
  const again = page.getByRole("link", { name: "Scrivi a Vera Test" });
  await expect(again).toHaveAttribute("href", directUrl);
  await expect(page.getByText("Chat già aperta").first()).toBeVisible();
});

test("lo staff non apre le chat dirette tra partecipanti", async ({ page }) => {
  expect(directUrl).not.toBe("");
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto(directUrl.replace("/app/", "/admin/"));
  await expect(page.getByRole("heading", { name: "Chat non trovata" })).toBeVisible();
  await expect(page.getByText(texts.direct)).toHaveCount(0);
});

test("annunci: li crea lo staff, i clienti li leggono soltanto", async ({ browser }) => {
  const coach = await openAs(browser, E2E_USERS.admin.email, /\/admin\/clienti$/);
  await coach.goto("/admin/chat");
  await chatList(coach).getByRole("button", { name: "Nuovo gruppo" }).click();
  const dialog = coach.getByRole("dialog", { name: "Nuovo gruppo" });
  await dialog.getByRole("radio", { name: /Annunci/ }).check();
  await dialog.getByLabel("Nome", { exact: true }).fill(texts.announcements);
  await dialog.getByRole("searchbox", { name: "Cerca per nome" }).fill("Gaia");
  await dialog.getByRole("checkbox", { name: /Gaia Test/ }).check();
  await expect(dialog.getByText("1 membro scelto")).toBeVisible();
  await dialog.getByRole("button", { name: "Crea" }).click();
  await expect(coach.getByText("Chat creata.")).toBeVisible();
  const conversation = coach.getByRole("region", {
    name: `Conversazione con ${texts.announcements}`,
  });
  await expect(conversation.getByText("Annunci · 2 membri")).toBeVisible();
  await conversation.getByLabel("Messaggio").fill(texts.welcome);
  await conversation.getByLabel("Messaggio").press("Enter");
  await expect(conversation.getByText(texts.welcome)).toBeVisible();

  const client = await openAs(browser, E2E_USERS.poster.email, /\/app\/bacheca$/);
  await client.goto("/app/chat");
  await chatList(client)
    .getByRole("link", { name: new RegExp(texts.announcements) })
    .click();
  const read = client.getByRole("region", { name: `Conversazione con ${texts.announcements}` });
  await expect(read.getByText(texts.welcome)).toBeVisible();
  await expect(read.getByText("Negli annunci scrive solo il team di coaching.")).toBeVisible();
  await expect(read.getByLabel("Messaggio")).toHaveCount(0);

  await client.context().close();
  await coach.context().close();
});

test("cliente In pausa: scrive al coach di riferimento, non apre nuove chat", async ({ page }) => {
  await login(page, E2E_USERS.pausedReader.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto("/app/chat/nuova");
  // Solo nella sezione visibile: finché React non la sposta, una copia resta nascosta nel flusso.
  await expect(
    page
      .getByRole("region", { name: "Nuova chat" })
      .getByText("Con il percorso in pausa o concluso non puoi aprire nuove chat."),
  ).toBeVisible();

  await page.goto("/app/chat");
  await expect(chatList(page).getByRole("link", { name: "Nuova chat" })).toHaveCount(0);
  await chatList(page)
    .getByRole("link", { name: /Ada Test/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Conversazione con Ada Test" }).getByLabel("Messaggio"),
  ).toBeVisible();
});
