import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import {
  E2E_ACTIVE_CLIENTS,
  E2E_MODULE_PREFIX,
  E2E_PASSWORD,
  E2E_PRIVATE_VIDEO_ID,
  E2E_REMOVED_VIDEO_ID,
  E2E_USERS,
} from "./users";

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

const NOTE = "Nota per i clienti (facoltativa)";

/** Apre "Aggiungi video": riprova il clic finché la modale si apre. */
async function openAddVideo(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Aggiungi video" });
  await expect(async () => {
    await page.getByRole("button", { name: "Aggiungi video" }).first().click();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  return dialog;
}

async function addVideo(
  page: Page,
  input: { url: string; youtubeId: string; title: string; module: string; draft?: boolean },
) {
  const dialog = await openAddVideo(page);
  const publish = dialog.getByRole("button", {
    name: input.draft ? "Salva come bozza" : "Pubblica",
  });
  await expect(publish).toBeDisabled();

  // Il link si verifica da solo; titolo, canale e anteprima arrivano da YouTube.
  await dialog.getByLabel("Link del video YouTube").fill(input.url);
  await expect(dialog.getByText("Video trovato e riproducibile nell'app")).toBeVisible();
  const preview = dialog.getByRole("region", { name: "Anteprima da YouTube" });
  await expect(preview).toContainText(`Video di prova ${input.youtubeId}`);
  await expect(preview).toContainText("Canale di prova · YouTube");
  await expect(preview.locator("img")).toHaveAttribute(
    "src",
    `https://i.ytimg.com/vi/${input.youtubeId}/hqdefault.jpg`,
  );
  const title = dialog.getByLabel("Titolo visibile ai clienti");
  await expect(title).toHaveValue(`Video di prova ${input.youtubeId}`);
  await title.fill(input.title);
  await dialog.getByLabel("Modulo", { exact: true }).selectOption({ label: input.module });

  await publish.click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText(
      input.draft ? `«${input.title}» salvato come bozza.` : `«${input.title}» pubblicato.`,
    ),
  ).toBeVisible();
  return dialog;
}

test("una coach crea due moduli con un sottomodulo, aggiunge tre video e ne modifica uno dalla stessa modale", async ({
  page,
}) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.getByRole("link", { name: "Video" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Video");

  await createModule(page, "Nuovo modulo", names.food);
  await createModule(page, "Nuovo modulo", names.training);
  await openModule(page, names.food);
  await createModule(page, "Nuovo sottomodulo", names.recipes);
  await expect(
    page.getByRole("region", { name: names.recipes }).getByRole("link", { name: names.food }),
  ).toBeVisible();

  // Il modulo aperto nella pagina è già scelto nella modale.
  const dialog = await openAddVideo(page);
  await expect(dialog.getByLabel("Modulo", { exact: true }).locator("option:checked")).toHaveText(
    `${names.food} › ${names.recipes}`,
  );
  await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect(dialog).toBeHidden();

  await addVideo(page, {
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    youtubeId: "dQw4w9WgXcQ",
    title: "Colazione proteica",
    module: `${names.food} › ${names.recipes}`,
  });
  await addVideo(page, {
    url: "https://youtu.be/jNQXAC9IVRw",
    youtubeId: "jNQXAC9IVRw",
    title: "Overnight oats",
    module: `${names.food} › ${names.recipes}`,
    draft: true,
  });
  await addVideo(page, {
    url: "https://www.youtube.com/shorts/9bZkp7q19f0",
    youtubeId: "9bZkp7q19f0",
    title: "Riscaldamento",
    module: names.training,
  });

  // Il sottomodulo ha due video: uno pubblicato, uno in bozza.
  await openModule(page, names.recipes);
  const rows = page.getByRole("row");
  // Solo le bozze hanno l'etichetta; ogni riga porta al video su YouTube.
  await expect(rows.filter({ hasText: "Colazione proteica" })).not.toContainText("Bozza");
  await expect(rows.filter({ hasText: "Overnight oats" })).toContainText("Bozza");
  const youtube = rows
    .filter({ hasText: "Colazione proteica" })
    .getByRole("link", { name: "youtu.be/dQw4w9WgXcQ (apre YouTube in una nuova scheda)" });
  await expect(youtube).toHaveAttribute("href", "https://youtu.be/dQw4w9WgXcQ");
  await expect(youtube).toHaveAttribute("target", "_blank");
  await expect(page.getByText("Visibile a: chi ha sbloccato")).toBeVisible();
  await expect(rows.filter({ hasText: "Colazione proteica" }).locator("img")).toHaveAttribute(
    "src",
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
  );
  await expect(page.getByRole("link", { name: new RegExp(names.recipes) })).toContainText(
    "2 video",
  );
  await expect(page.getByRole("link", { name: new RegExp(names.training) })).toContainText(
    "1 video",
  );

  // Un clic sul titolo apre la stessa modale, già verificata: si cambiano titolo e nota.
  await page.getByRole("button", { name: "Colazione proteica", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Modifica video" });
  await expect(edit.getByText("Video trovato e riproducibile nell'app")).toBeVisible();
  await expect(edit.getByRole("button", { name: "Pubblica" })).toHaveCount(0);
  await edit.getByLabel("Titolo visibile ai clienti").fill("Colazione proteica veloce");
  const note = edit.getByRole("textbox", { name: NOTE });
  await note.click();
  await edit.getByRole("button", { name: "Grassetto" }).click();
  await page.keyboard.type("Ingredienti");
  await edit.getByRole("button", { name: "Grassetto" }).click();
  await page.keyboard.press("Enter");
  await edit.getByRole("button", { name: "Elenco puntato" }).click();
  await page.keyboard.type("Uova");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Avena");
  await expect(edit.getByText("20/1.000")).toBeVisible();
  await edit.getByRole("button", { name: "Salva modifiche" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText("Modifiche a «Colazione proteica veloce» salvate.")).toBeVisible();
  await expect(rows.filter({ hasText: "Colazione proteica veloce" })).not.toContainText("Bozza");

  // Riaperta da "Modifica": la nota formattata è stata salvata.
  await page.getByRole("button", { name: "Modifica Colazione proteica veloce" }).click();
  await expect(edit.getByRole("textbox", { name: NOTE }).locator("strong")).toHaveText(
    "Ingredienti",
  );
  await expect(edit.getByRole("textbox", { name: NOTE }).locator("li")).toHaveText([
    "Uova",
    "Avena",
  ]);
  // Senza modifiche si chiude senza conferma.
  await page.keyboard.press("Escape");
  await expect(edit).toBeHidden();
});

test("la modale spiega i link non validi, privati o rimossi e chiede conferma prima di perdere le modifiche", async ({
  page,
}) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/video");
  const dialog = await openAddVideo(page);
  const url = dialog.getByLabel("Link del video YouTube");
  const publish = dialog.getByRole("button", { name: "Pubblica" });

  await url.fill("https://vimeo.com/123");
  await expect(
    dialog.getByText("Link non valido: incolla il link di un video YouTube."),
  ).toBeVisible();
  await url.fill(`https://www.youtube.com/watch?v=${E2E_PRIVATE_VIDEO_ID}`);
  await expect(dialog.getByText(/Video privato o con l'incorporamento disattivato/)).toBeVisible();
  await url.fill(`https://youtu.be/${E2E_REMOVED_VIDEO_ID}`);
  await expect(dialog.getByText("Video non trovato o rimosso: controlla il link.")).toBeVisible();
  // Senza un video verificato non si salva.
  await expect(publish).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Salva come bozza" })).toBeDisabled();

  // Con modifiche, Esc e Annulla chiedono conferma.
  await page.keyboard.press("Escape");
  const discard = page.getByRole("dialog", { name: "Uscire senza salvare?" });
  await expect(discard).toBeVisible();
  await discard.getByRole("button", { name: "Continua a modificare" }).click();
  await expect(discard).toBeHidden();
  await expect(url).toHaveValue(`https://youtu.be/${E2E_REMOVED_VIDEO_ID}`);
  await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
  await discard.getByRole("button", { name: "Esci senza salvare" }).click();
  await expect(dialog).toBeHidden();
});

test("un video si elimina dalla modale o dalla riga, dopo una conferma", async ({ page }) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/video");
  await openModule(page, names.training);
  await page.getByRole("button", { name: "Modifica Riscaldamento" }).click();
  const edit = page.getByRole("dialog", { name: "Modifica video" });
  await edit.getByRole("button", { name: "Elimina video" }).click();
  const confirm = page.getByRole("dialog", { name: "Eliminare il video?" });
  await expect(confirm).toContainText("perdono il loro avanzamento");
  await confirm.getByRole("button", { name: "Elimina video" }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText("«Riscaldamento» eliminato.")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Riscaldamento" })).toHaveCount(0);

  // Dal cestino della riga: stessa conferma, senza aprire la modale.
  await openModule(page, names.recipes);
  await page.getByRole("button", { name: "Elimina Overnight oats" }).click();
  const rowConfirm = page.getByRole("dialog", { name: "Eliminare il video?" });
  await expect(rowConfirm).toContainText("«Overnight oats»");
  await rowConfirm.getByRole("button", { name: "Elimina video" }).click();
  await expect(page.getByText("«Overnight oats» eliminato.")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Overnight oats" })).toHaveCount(0);
});

test("un modulo con contenuti non si elimina; uno vuoto sì; l'ordine si cambia da tastiera", async ({
  page,
}) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/video");

  await openModule(page, names.food);
  await expect(page.getByRole("button", { name: "Elimina modulo" })).toBeDisabled();
  await expect(page.getByText("Per eliminarlo togli prima video e sottomoduli.")).toBeVisible();

  // Trascinamento da tastiera: il modulo Allenamento sale di una posizione.
  const tree = page.getByRole("navigation", { name: "Moduli" });
  const rootTitles = async () =>
    (await tree.locator(':scope > ul > li > div a [data-slot="module-title"]').allInnerTexts()).map(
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
