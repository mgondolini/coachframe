import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_PASSWORD, E2E_USERS } from "./users";

// Moduli e ordine sono condivisi da tutti: i test di questo file girano uno dopo l'altro.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  food: `${E2E_MODULE_PREFIX}Alimentazione ${run}`,
  training: `${E2E_MODULE_PREFIX}Allenamento ${run}`,
  recipes: `${E2E_MODULE_PREFIX}Ricette ${run}`,
};

/** Apre un modulo dall'albero e aspetta che il suo riquadro sia caricato. */
async function openModule(page: Page, title: string) {
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
}

async function createModule(page: Page, trigger: RegExp | string, title: string) {
  const dialog = page.getByRole("dialog");
  // Riprova il clic finché la modale si apre: in sviluppo la pagina può non essere ancora pronta.
  await expect(async () => {
    await page.getByRole("button", { name: trigger }).first().click();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  await dialog.getByLabel("Nome").fill(title);
  await dialog.getByRole("button", { name: "Salva modulo" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
}

async function addVideo(
  page: Page,
  input: { url: string; title: string; module: string; draft?: boolean },
) {
  await page.getByRole("link", { name: "Aggiungi video" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Aggiungi video");
  await page.getByLabel("Link del video YouTube").fill(input.url);
  await page.getByRole("button", { name: "Verifica" }).click();
  await expect(page.getByText("Collegato")).toBeVisible();
  // Il titolo letto da YouTube si può cambiare.
  await expect(page.getByLabel("Titolo visibile ai clienti")).not.toHaveValue("");
  await page.getByLabel("Titolo visibile ai clienti").fill(input.title);
  await page.getByLabel("Modulo", { exact: true }).selectOption({ label: input.module });
  await page.getByLabel("Nota per i clienti (facoltativa)").fill("Da guardare con calma.");
  if (input.draft) await page.getByLabel("Salva come bozza").check();
  await expect(page.getByRole("region", { name: "Come lo vedranno i clienti" })).toContainText(
    input.title,
  );
  await page.getByRole("button", { name: "Salva video" }).click();
  await expect(page).toHaveURL(/\/admin\/video\?modulo=/);
  await expect(page.getByRole("row").filter({ hasText: input.title })).toBeVisible();
}

test("una coach crea due moduli con un sottomodulo e aggiunge tre video", async ({ page }) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole("link", { name: "Video" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Video");

  await createModule(page, "Nuovo modulo", names.food);
  await createModule(page, "Nuovo modulo", names.training);
  await openModule(page, names.food);
  await createModule(page, "Nuovo sottomodulo", names.recipes);
  await expect(
    page.getByRole("region", { name: names.recipes }).getByRole("link", { name: names.food }),
  ).toBeVisible();

  await addVideo(page, {
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    title: "Colazione proteica",
    module: `${names.food} › ${names.recipes}`,
  });
  await addVideo(page, {
    url: "https://youtu.be/jNQXAC9IVRw",
    title: "Overnight oats",
    module: `${names.food} › ${names.recipes}`,
    draft: true,
  });
  await addVideo(page, {
    url: "https://www.youtube.com/shorts/9bZkp7q19f0",
    title: "Riscaldamento",
    module: names.training,
  });

  // Il sottomodulo ha due video: uno pubblicato, uno in bozza.
  await openModule(page, names.recipes);
  const rows = page.getByRole("row");
  await expect(rows.filter({ hasText: "Colazione proteica" })).toContainText("Pubblicato");
  await expect(rows.filter({ hasText: "Overnight oats" })).toContainText("Bozza");
  await expect(rows.filter({ hasText: "Colazione proteica" }).locator("img")).toHaveAttribute(
    "src",
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  );
  await expect(page.getByRole("link", { name: new RegExp(names.recipes) })).toContainText("2");
  await expect(page.getByRole("link", { name: new RegExp(names.training) })).toContainText("1");
});

test("Verifica rifiuta link non validi e video privati", async ({ page }) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/video/nuovo");
  const url = page.getByLabel("Link del video YouTube");
  await url.fill("https://vimeo.com/123");
  await page.getByRole("button", { name: "Verifica" }).click();
  await expect(page.getByText("Questo non sembra il link di un video YouTube.")).toBeVisible();
  await url.fill("https://www.youtube.com/watch?v=privato0000");
  await page.getByRole("button", { name: "Verifica" }).click();
  await expect(page.getByText(/Non troviamo il video/)).toBeVisible();
  // Senza verifica non si salva.
  await page.getByLabel("Titolo visibile ai clienti").fill("Senza link");
  await page.getByRole("button", { name: "Salva video" }).click();
  await expect(page.getByText(/Premi "Verifica"/)).toBeVisible();
});

test("un modulo con contenuti non si elimina; uno vuoto sì; l'ordine si cambia da tastiera", async ({
  page,
}) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/video");

  await openModule(page, names.food);
  await expect(page.getByRole("button", { name: "Elimina modulo" })).toBeDisabled();
  await expect(page.getByText("Per eliminarlo togli prima video e sottomoduli.")).toBeVisible();

  // Trascinamento da tastiera: il modulo Allenamento sale di una posizione.
  const tree = page.getByRole("navigation", { name: "Moduli" });
  const rootTitles = async () =>
    (await tree.locator(":scope > ul > li > div a > span:first-child").allInnerTexts()).map(
      (text) => text.trim(),
    );
  const before = await rootTitles();
  const from = before.indexOf(names.training);
  expect(from).toBeGreaterThan(0);
  await tree.getByRole("button", { name: `Sposta ${names.training}` }).focus();
  // Ogni passo è annunciato allo screen reader: si aspetta l'annuncio prima del tasto dopo.
  const announcement = page.getByRole("status").filter({ hasText: names.training });
  await page.keyboard.press("Space");
  await expect(announcement).toContainText(`posizione ${from + 1}`);
  // Il sensore da tastiera si attiva un attimo dopo lo Spazio: se la freccia arriva prima, si ripete.
  await expect(async () => {
    if (!(await announcement.innerText()).includes(`posizione ${from} `)) {
      await page.keyboard.press("ArrowUp");
    }
    await expect(announcement).toContainText(`posizione ${from} `, { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Space");
  await expect(page.getByText("Ordine salvato.")).toBeVisible();
  await page.reload();
  await expect(tree.getByRole("button", { name: `Sposta ${names.training}` })).toBeVisible();
  const after = await rootTitles();
  expect(after.indexOf(names.training)).toBe(from - 1);

  // Un modulo vuoto si elimina.
  const empty = `${E2E_MODULE_PREFIX}Vuoto ${run}`;
  await createModule(page, "Nuovo modulo", empty);
  await page.getByRole("button", { name: "Elimina modulo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Elimina modulo" }).click();
  await expect(page.getByText("Modulo eliminato.")).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(empty) })).toHaveCount(0);
});

test("un cliente vede i video solo dei moduli sbloccati (S-02)", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const viewer = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: module } = await admin
    .from("modules")
    .insert({ title: `${E2E_MODULE_PREFIX}Accesso ${run}` })
    .select("id")
    .single();
  const { data: sub } = await admin
    .from("modules")
    .insert({ title: `${E2E_MODULE_PREFIX}Accesso sub ${run}`, parent_id: module!.id })
    .select("id")
    .single();
  await admin.from("videos").insert([
    { module_id: sub!.id, title: "Pubblicato", youtube_id: "dQw4w9WgXcQ", status: "published" },
    { module_id: sub!.id, title: "Bozza", youtube_id: "jNQXAC9IVRw", status: "draft" },
  ]);
  const { data: client } = await admin
    .from("clients")
    .select("id")
    .eq("phone", E2E_ACTIVE_CLIENTS.viewer)
    .single();

  const signIn = await viewer.auth.signInWithPassword({
    email: E2E_USERS.viewer.email,
    password: E2E_PASSWORD,
  });
  expect(signIn.error).toBeNull();
  const visibleVideos = async () =>
    (await viewer.from("videos").select("title").eq("module_id", sub!.id)).data ?? [];

  // Il modulo si vede (per il lucchetto), i suoi video no.
  const { data: modules } = await viewer.from("modules").select("id").eq("id", module!.id);
  expect(modules).toHaveLength(1);
  expect(await visibleVideos()).toEqual([]);

  // Sbloccato il modulo principale: il sottomodulo segue, ma le bozze restano nascoste.
  await admin.from("module_access").insert({ client_id: client!.id, module_id: module!.id });
  expect(await visibleVideos()).toEqual([{ title: "Pubblicato" }]);

  // Il cliente non scrive moduli né sblocchi.
  const write = await viewer.from("modules").insert({ title: `${E2E_MODULE_PREFIX}Mio` });
  expect(write.error).not.toBeNull();
  const unlock = await viewer
    .from("module_access")
    .insert({ client_id: client!.id, module_id: module!.id });
  expect(unlock.error).not.toBeNull();
});
