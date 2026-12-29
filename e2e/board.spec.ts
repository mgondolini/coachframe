import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_MODULE_PREFIX, E2E_PASSWORD, E2E_USERS } from "./users";

// Bacheca (B-01…B-07, A-11, A-12, S-04). I passi usano gli stessi post: in ordine.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  scroll: `${E2E_MODULE_PREFIX}Scroll ${run}`,
  newTopic: `${E2E_MODULE_PREFIX}Nuovo ${run}`,
  oldPost: `Post di due giorni fa ${run}`,
  clientPost: `Ho chiuso la prima vendita ${run}`,
  staffPost: `Sfida della settimana ${run}`,
};
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";

/** Database con la chiave segreta: prepara i dati. */
function db() {
  return createClient<Database>(url, process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { persistSession: false },
  });
}

/** Database come la cliente che scrive: i post passano dalle stesse funzioni dell'app. */
async function asPoster() {
  const supabase = createClient<Database>(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { auth: { persistSession: false } },
  );
  const { error } = await supabase.auth.signInWithPassword({
    email: E2E_USERS.poster.email,
    password: E2E_PASSWORD,
  });
  if (error) throw new Error(`Accesso di prova: ${error.message}`);
  return supabase;
}

test.beforeAll(async () => {
  const admin = db();
  const topic = (
    await admin
      .from("topics")
      .insert({ name: names.scroll, color: "aqua" })
      .select("id")
      .single()
      .throwOnError()
  ).data;

  // 15 post sul tema dello scroll: la prima pagina ne mostra 10.
  const poster = await asPoster();
  for (let i = 1; i <= 15; i++) {
    const { error } = await poster.rpc("create_post", {
      p_body: `Post numero ${String(i).padStart(2, "0")} ${run}`,
      p_topic_ids: [topic.id],
    });
    if (error) throw new Error(`Post di prova: ${error.message}`);
  }

  // Un post di prima della pausa di pausedReader (ieri): lo deve poter leggere.
  const marketing = (
    await admin.from("topics").select("id").eq("name", "Marketing").single().throwOnError()
  ).data;
  const { data: old, error } = await poster.rpc("create_post", {
    p_body: names.oldPost,
    p_topic_ids: [marketing.id],
  });
  if (error || !old) throw new Error(`Post vecchio: ${error?.message}`);
  await admin
    .from("posts")
    .update({ created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() })
    .eq("id", old)
    .throwOnError();
});

test("la cliente pubblica, filtra per tema, modifica ed elimina il proprio post", async ({
  page,
}) => {
  await login(page, E2E_USERS.poster.email);
  await page.getByRole("link", { name: "Bacheca", exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bacheca" })).toBeVisible();

  const publish = page.getByRole("button", { name: "Pubblica" });
  await page.getByLabel("Scrivi un post").fill(names.clientPost);
  await expect(publish).toBeDisabled();
  const composer = page.getByRole("form", { name: "Nuovo post" });
  await composer.getByRole("button", { name: "Vendite", exact: true }).click();
  await publish.click();
  await expect(page.getByText("Post pubblicato.")).toBeVisible();

  const post = page.getByRole("article").filter({ hasText: names.clientPost });
  await expect(post).toBeVisible();
  await expect(post.getByText("Coach", { exact: true })).toHaveCount(0);

  // Filtro per tema dall'indirizzo e dai chip del post.
  await page.goto("/app/bacheca?tema=marketing");
  await expect(page.getByText(names.oldPost)).toBeVisible();
  await expect(page.getByText(names.clientPost)).toHaveCount(0);
  await page.goto("/app/bacheca");
  await post.getByRole("link", { name: "Mostra i post su Vendite" }).click();
  await expect(page).toHaveURL(/\?tema=vendite$/);
  await expect(post).toBeVisible();

  // Modifica: testo nuovo e "modificato".
  await post.getByRole("button", { name: /^Azioni sul post di Gaia/ }).click();
  await page.getByRole("menuitem", { name: "Modifica" }).click();
  const dialog = page.getByRole("dialog", { name: "Modifica post" });
  await dialog.getByLabel("Testo").fill(`${names.clientPost}, con il preventivo`);
  await dialog.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("Post modificato.")).toBeVisible();
  const edited = page.getByRole("article").filter({ hasText: "con il preventivo" });
  await expect(edited.getByText(/modificato/)).toBeVisible();

  // La cliente non ha le azioni dello staff.
  await edited.getByRole("button", { name: /^Azioni sul post di Gaia/ }).click();
  await expect(page.getByRole("menuitem", { name: "Fissa in cima" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Elimina" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Elimina" }).click();
  await expect(page.getByText("Post eliminato.")).toBeVisible();
  await expect(page.getByText("con il preventivo")).toHaveCount(0);
});

// PNG di 1×1 pixel: basta per caricare e mostrare una foto.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/lQyXkQAAAABJRU5ErkJggg==",
  "base64",
);

test("post con grassetto, elenco e due foto; nella modifica se ne toglie una", async ({ page }) => {
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  const composer = page.getByRole("form", { name: "Nuovo post" });
  const editor = composer.getByLabel("Scrivi un post");

  await editor.click();
  await composer.getByRole("button", { name: "Grassetto" }).click();
  await editor.pressSequentially(`Risultati ${run}`);
  await composer.getByRole("button", { name: "Grassetto" }).click();
  await editor.press("Enter");
  await composer.getByRole("button", { name: "Elenco puntato" }).click();
  await editor.pressSequentially("Primo cliente");
  await editor.press("Enter");
  await editor.pressSequentially("Secondo cliente");
  // Testo semplice: "Risultati …", poi le voci dell'elenco con "• ".
  const text = `Risultati ${run}\n• Primo cliente\n• Secondo cliente`;
  await expect(composer.getByText(`${text.length}/2000`)).toBeVisible();

  await composer.locator('input[type="file"]').setInputFiles([
    { name: "uno.png", mimeType: "image/png", buffer: PIXEL },
    { name: "due.png", mimeType: "image/png", buffer: PIXEL },
  ]);
  const previews = composer.getByRole("list", { name: "Foto del post" }).getByRole("img");
  await expect(previews).toHaveCount(2);
  await expect(composer.getByRole("status")).toHaveCount(0, { timeout: 15_000 });
  // Un file che non è una foto non si carica.
  await composer
    .locator('input[type="file"]')
    .setInputFiles({ name: "nota.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(composer.getByText("Puoi allegare foto JPG, PNG o WebP.")).toBeVisible();

  await composer.getByRole("button", { name: "Vendite", exact: true }).click();
  await page.getByRole("button", { name: "Pubblica" }).click();
  await expect(page.getByText("Post pubblicato.")).toBeVisible();

  const post = page.getByRole("article").filter({ hasText: `Risultati ${run}` });
  await expect(post.locator("strong")).toHaveText(`Risultati ${run}`);
  await expect(post.getByRole("listitem").filter({ hasText: "Secondo cliente" })).toBeVisible();
  const photos = post.getByRole("list", { name: "2 foto del post" }).getByRole("img");
  await expect(photos).toHaveCount(2);
  await expect(photos.first()).toHaveAttribute("src", /\/storage\/v1\/object\/sign\/post-images\//);

  // Un clic apre la foto a grandezza piena.
  await post.getByRole("button", { name: /Foto 1 di 2 del post di Gaia/ }).click();
  const viewer = page.getByRole("dialog", { name: "Foto 1 di 2" });
  await expect(viewer.getByRole("img")).toBeVisible();
  await page.keyboard.press("Escape");

  // Modifica: si toglie una foto; il testo formattato resta.
  await post.getByRole("button", { name: /^Azioni sul post di Gaia/ }).click();
  await page.getByRole("menuitem", { name: "Modifica" }).click();
  const dialog = page.getByRole("dialog", { name: "Modifica post" });
  await expect(dialog.locator("strong")).toHaveText(`Risultati ${run}`);
  await dialog.getByRole("button", { name: "Togli la foto 2" }).click();
  await dialog.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("Post modificato.")).toBeVisible();
  await expect(post.getByRole("list", { name: "Foto del post" }).getByRole("img")).toHaveCount(1);
  await expect(post.locator("strong")).toHaveText(`Risultati ${run}`);

  // Dopo un ricaricamento è tutto salvato.
  await page.reload();
  await expect(post.getByRole("list", { name: "Foto del post" }).getByRole("img")).toHaveCount(1);
  await expect(post.getByText(/modificato/)).toBeVisible();
});

test("scroll infinito: 10 post alla volta, poi la fine dell'elenco", async ({ page }) => {
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto(`/app/bacheca?tema=${slug(names.scroll)}`);
  const posts = page.getByRole("article").filter({ hasText: run });
  await expect(posts).toHaveCount(10);
  await expect(posts.first()).toContainText("Post numero 15");

  await page.getByText("Carico altri post…").scrollIntoViewIfNeeded();
  await expect(posts).toHaveCount(15);
  await expect(posts.last()).toContainText("Post numero 01");
  await expect(page.getByText("Hai visto tutti i post.")).toBeVisible();
});

test("lo staff scrive come Coach, fissa in cima e nasconde un post", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);
  await page.getByRole("link", { name: "Bacheca", exact: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/bacheca$/);

  await page.getByLabel("Scrivi un post").fill(names.staffPost);
  await page
    .getByRole("form", { name: "Nuovo post" })
    .getByRole("button", { name: "Marketing", exact: true })
    .click();
  await page.getByRole("button", { name: "Pubblica" }).click();
  await expect(page.getByText("Post pubblicato.")).toBeVisible();

  const staffPost = page.getByRole("article").filter({ hasText: names.staffPost });
  await expect(staffPost.getByText("Coach", { exact: true })).toBeVisible();

  // Fissa il post vecchio della cliente: va in cima, sopra quello appena scritto.
  await page.goto("/admin/bacheca?tema=marketing");
  const old = page.getByRole("article").filter({ hasText: names.oldPost });
  await old.getByRole("button", { name: /^Azioni sul post di Gaia/ }).click();
  await page.getByRole("menuitem", { name: "Fissa in cima" }).click();
  await expect(page.getByText("Post fissato in cima.")).toBeVisible();
  await expect(page.getByRole("article").first()).toContainText(names.oldPost);
  await expect(page.getByRole("article").first().getByText("Post fissato")).toBeVisible();

  // Nasconde un post della cliente.
  const hidden = page.getByRole("article").filter({ hasText: `Post numero 15 ${run}` });
  await page.goto(`/admin/bacheca?tema=${slug(names.scroll)}`);
  // Menu aperto da tastiera: col mouse, se il menu si apre sotto il puntatore, il rilascio
  // può scegliere la voce che c'è lì.
  const actions = hidden.getByRole("button", { name: /^Azioni sul post di Gaia/ });
  await actions.focus();
  await actions.press("Enter");
  await page.getByRole("menuitem", { name: "Nascondi" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Nascondi" }).click();
  await expect(page.getByText("Post nascosto.")).toBeVisible();
  await expect(hidden).toHaveCount(0);
});

test("la cliente In pausa legge solo i post fino alla pausa e non scrive", async ({ page }) => {
  await login(page, E2E_USERS.pausedReader.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto("/app/bacheca");
  await expect(page.getByText(/puoi leggere i post fino al/)).toBeVisible();
  await expect(page.getByLabel("Scrivi un post")).toHaveCount(0);
  await expect(page.getByText(names.oldPost)).toBeVisible();
  await expect(page.getByText(names.staffPost)).toHaveCount(0);
  await expect(page.getByText(`Post numero 14 ${run}`)).toHaveCount(0);
  // Sul post vecchio nessuna azione: nemmeno quelle dell'autore.
  await expect(page.getByRole("button", { name: /^Azioni sul post/ })).toHaveCount(0);
});

test("admin: nuovo tema con anteprima, archivia e ripristina", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);
  await page.getByRole("link", { name: "Temi della bacheca" }).first().click();
  await expect(page).toHaveURL(/\/admin\/temi$/);

  const form = page.getByRole("region", { name: "Nuovo tema" });
  await form.getByLabel("Nome").fill(names.newTopic);
  await expect(form.getByText(names.newTopic, { exact: true })).toBeVisible();
  await form.getByRole("radio", { name: "Rosa" }).check({ force: true });
  await form.getByRole("button", { name: "Aggiungi tema" }).click();
  await expect(page.getByText(`Tema ${names.newTopic} aggiunto.`)).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: names.newTopic });
  await expect(row.getByText("Attivo")).toBeVisible();
  await expect(row.getByRole("cell", { name: "0", exact: true })).toBeVisible();
  // Il tema con i 15 post mostra il conteggio (uno è stato nascosto).
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: names.scroll })
      .getByRole("cell", { name: "14", exact: true }),
  ).toBeVisible();

  await row.getByRole("button", { name: `Archivia ${names.newTopic}` }).click();
  await expect(row.getByText("Archiviato", { exact: true })).toBeVisible();

  // Archiviato: non si sceglie per i post nuovi.
  await page.goto("/admin/bacheca");
  await expect(
    page.getByRole("form", { name: "Nuovo post" }).getByRole("button", { name: names.newTopic }),
  ).toHaveCount(0);

  await page.goto("/admin/temi");
  await row.getByRole("button", { name: `Ripristina ${names.newTopic}` }).click();
  await expect(row.getByText("Attivo")).toBeVisible();

  // Ordine con il trascinamento da tastiera: il tema nuovo sale di un posto (A-11).
  const order = () => page.locator("tbody tr td:nth-child(2)").allTextContents();
  const before = await order();
  const index = before.indexOf(names.newTopic);
  await row.getByRole("button", { name: `Sposta ${names.newTopic}` }).focus();
  // Come nei video: si aspetta l'annuncio di ogni passo prima del tasto dopo.
  const announcement = page.getByRole("status").filter({ hasText: names.newTopic });
  await page.keyboard.press("Space");
  await expect(announcement).toContainText(`posizione ${index + 1}`);
  await expect(async () => {
    if (!(await announcement.innerText()).includes(`posizione ${index} `)) {
      await page.keyboard.press("ArrowUp");
    }
    await expect(announcement).toContainText(`posizione ${index} `, { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Space");
  await expect(page.getByText("Ordine salvato.")).toBeVisible();
  await page.reload();
  expect((await order()).indexOf(names.newTopic)).toBe(index - 1);
});
