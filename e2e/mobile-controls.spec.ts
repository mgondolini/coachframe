import { expect, type Locator, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

test.use({ viewport: { width: 390, height: 844 } });

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("Elemento senza riquadro");
  const radius = await locator.evaluate((element) => getComputedStyle(element).borderRadius);
  return { ...rect, radius };
}

test.beforeEach(async ({ page }) => {
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app$/);
});

test("in Home la card dell'ultimo messaggio non ha campi di testo", async ({ page }) => {
  await expect(page.getByRole("region", { name: "Ultimo messaggio dai coach" })).toBeVisible();
  await expect(page.locator("main").getByRole("textbox")).toHaveCount(0);
  await expect(
    page.locator('main textarea, main input:not([type="hidden"])').filter({ visible: true }),
  ).toHaveCount(0);
});

test("in Chat Nuova chat e la ricerca hanno lo stesso riquadro", async ({ page }) => {
  await page.goto("/app/chat");
  const list = page.getByRole("navigation", { name: "Conversazioni" });
  const newChat = await box(list.getByRole("link", { name: "Nuova chat" }));
  const search = await box(list.getByRole("searchbox").locator(".."));
  expect(Math.abs(newChat.x - search.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(newChat.width - search.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(newChat.height - search.height)).toBeLessThanOrEqual(1);
  expect(newChat.height).toBe(48);
  expect(newChat.radius).toBe(search.radius);

  // Riga di scrittura: immagine e invio quadrati, uguali e alti quanto il campo vuoto.
  await list
    .getByRole("link")
    .filter({ hasText: /Ada Test/ })
    .first()
    .click();
  const field = await box(page.getByLabel("Messaggio"));
  const attach = await box(page.getByRole("button", { name: "Allega un'immagine o un PDF" }));
  const send = await box(page.getByRole("button", { name: "Invia" }));
  expect(attach.width).toBe(attach.height);
  expect(send).toMatchObject({ width: attach.width, height: attach.height, radius: attach.radius });
  expect(attach.height).toBe(field.height);
  expect(field.radius).toBe(attach.radius);

  // Il campo cresce fino a 4 righe; i pulsanti restano uguali.
  await page.getByLabel("Messaggio").fill("1\n2\n3\n4\n5\n6");
  const tall = await box(page.getByLabel("Messaggio"));
  expect(tall.height).toBeGreaterThan(field.height);
  expect(tall.height).toBeLessThanOrEqual(4 * 24 + 22 + 1);
  expect(await box(page.getByRole("button", { name: "Invia" }))).toMatchObject({
    width: attach.width,
    height: attach.height,
  });
});

test("la pillola attiva della barra in basso ha la stessa misura in ogni pagina", async ({
  page,
}) => {
  const bar = page.getByRole("navigation", { name: "Menu principale" }).last();
  const pills: { path: string; width: number; height: number; top: number; left: number }[] = [];
  for (const [path, name] of [
    ["/app", "Home"],
    ["/app/video", "Video"],
    ["/app/bacheca", "Bacheca"],
    ["/app/chat", "Chat"],
  ] as const) {
    await page.goto(path);
    const active = bar.locator('a[aria-current="page"]');
    await expect(active).toHaveAccessibleName(new RegExp(name));
    const [pill, nav] = await Promise.all([box(active), box(bar)]);
    pills.push({
      path,
      width: Math.round(pill.width),
      height: Math.round(pill.height),
      top: Math.round(pill.y - nav.y),
      left: Math.round(pill.x - nav.x),
    });
  }
  const [first, ...rest] = pills;
  for (const pill of rest) {
    expect({ ...pill, path: first!.path, left: 0 }).toEqual({ ...first!, left: 0 });
  }
  // Colonne uguali: ogni voce parte dove finisce la precedente, più lo spazio tra le voci.
  const lefts = pills.map((pill) => pill.left);
  const step = lefts[1]! - lefts[0]!;
  expect(Math.abs(lefts[2]! - lefts[1]! - step)).toBeLessThanOrEqual(1);
  expect(Math.abs(lefts[3]! - lefts[2]! - step)).toBeLessThanOrEqual(1);
});
