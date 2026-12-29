import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

// Ritocchi su telefono (sotto i 768 px): conversazione a tutto schermo senza le barre
// dell'app, campo visibile con la tastiera aperta, riquadro "Scrivi un post" a tutta larghezza.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("conversazione a tutto schermo: niente margini, niente barra in basso, campo sopra la tastiera", async ({
  page,
}) => {
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  const bottomBar = page.getByRole("navigation", { name: "Menu principale" });
  await page.goto("/app/chat");
  // Nell'elenco delle chat la barra in basso resta.
  await expect(bottomBar).toBeVisible();
  await page
    .getByRole("navigation", { name: "Conversazioni" })
    .getByRole("link", { name: /Ada Test · .*Vendite/ })
    .click();

  const conversation = page.getByRole("region", { name: "Conversazione con Ada Test" });
  await expect(conversation).toBeVisible();
  await expect(bottomBar).toBeHidden();
  // Al posto dell'intestazione dell'app c'è quella della conversazione, alta 56 px.
  await expect(page.getByRole("link", { name: "Bacheca" })).toBeHidden();
  const frame = await conversation.boundingBox();
  expect(frame).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  const header = await conversation.locator("header").boundingBox();
  expect(header?.height).toBe(56);
  await expect(conversation.getByRole("link", { name: "Torna alle chat" })).toBeVisible();

  const field = conversation.getByLabel("Messaggio");
  await expect(field).toHaveAttribute("placeholder", "Scrivi un messaggio");
  const send = await conversation.getByRole("button", { name: "Invia" }).boundingBox();
  expect(send).toMatchObject({ width: 44, height: 44 });
  const fieldBox = await field.boundingBox();
  expect(fieldBox!.y + fieldBox!.height).toBeLessThanOrEqual(844);

  // Tastiera aperta (emulata): la parte visibile si accorcia, il campo resta sopra.
  await field.focus();
  await page.setViewportSize({ width: 390, height: 500 });
  await expect
    .poll(async () => {
      const current = await field.boundingBox();
      return current ? current.y + current.height : Infinity;
    })
    .toBeLessThanOrEqual(500);
  await expect(field).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });

  // Tornando all'elenco le barre dell'app tornano.
  await conversation.getByRole("link", { name: "Torna alle chat" }).click();
  await expect(bottomBar).toBeVisible();
});

test("bacheca: il riquadro chiuso è un campo da 48 px; aperto, editor e temi partono dallo stesso bordo", async ({
  page,
}) => {
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  const form = page.getByRole("form", { name: "Nuovo post" });
  const editor = form.getByRole("combobox", { name: "Scrivi un post" });
  await expect(editor).toBeVisible();

  // Chiuso: solo il campo, una riga, senza avatar, barra di formattazione, foto e temi.
  const closed = await editor.evaluate(
    (element) => element.parentElement!.parentElement!.getBoundingClientRect().height,
  );
  expect(closed).toBe(48);
  await expect(form.getByRole("toolbar")).toBeHidden();
  await expect(form.getByRole("button", { name: "Aggiungi foto" })).toBeHidden();
  await expect(form.getByRole("button", { name: "Pubblica" })).toBeHidden();

  await editor.click();
  await expect(form.getByRole("toolbar")).toBeVisible();
  const photos = form.getByRole("button", { name: "Aggiungi foto" });
  await expect(photos).toBeVisible();
  // Il testo sui formati compare solo dopo il tocco su Aggiungi foto.
  // (resta per i lettori di schermo, nascosto alla vista).
  await expect(form.getByText(/^Fino a 4 foto/)).toHaveClass(/max-md:sr-only/);

  const editorLeft = await editor.evaluate(
    (element) => element.parentElement!.parentElement!.getBoundingClientRect().left,
  );
  const topics = form.getByRole("group", { name: /Temi del post/ });
  await expect(topics).toBeVisible();
  const topicsBox = await topics.boundingBox();
  const firstChip = await topics.getByRole("button").first().boundingBox();
  const formBox = await form.boundingBox();
  // Card a 16 px dal bordo della pagina; dentro, 16 px di padding oltre al bordo da 1 px.
  expect(formBox!.x).toBe(16);
  expect(editorLeft).toBe(33);
  expect(topicsBox!.x).toBe(editorLeft);
  expect(firstChip!.x).toBe(editorLeft);
  expect(firstChip!.height).toBe(36);

  // Contatore a destra, sulla stessa riga del pulsante foto (40 px).
  const photosBox = await photos.boundingBox();
  const counter = await form.getByText(/^0\/2000$/).boundingBox();
  expect(photosBox!.height).toBe(40);
  expect(
    Math.abs(photosBox!.y + photosBox!.height / 2 - (counter!.y + counter!.height / 2)),
  ).toBeLessThan(2);
  expect(counter!.x + counter!.width).toBeCloseTo(formBox!.x + formBox!.width - 17, 0);
  // Nessun avatar nel riquadro.
  await expect(form.locator("[data-slot='avatar']")).toBeHidden();
});
