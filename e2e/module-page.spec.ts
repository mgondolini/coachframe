import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_PASSWORD, E2E_USERS } from "./users";

// Pagina del modulo divisa in sezioni (V-02): una cliente sola, i passi condividono i dati.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  root: `${E2E_MODULE_PREFIX}Comunicazione ${run}`,
  subA: `${E2E_MODULE_PREFIX}Comunicare bene ${run}`,
  subB: `${E2E_MODULE_PREFIX}Scrivere per vendere ${run}`,
};
/** Video in ordine: due diretti, due nel primo sottomodulo, uno nel secondo. */
const VIDEOS = [
  { key: "intro1", module: "root", title: `Perché ti ascoltano ${run}`, youtube: "aqz-KE-bpKQ" },
  {
    key: "intro2",
    module: "root",
    title: `Il messaggio in una frase ${run}`,
    youtube: "jNQXAC9IVRw",
  },
  { key: "a1", module: "subA", title: `Parlare chiaro ${run}`, youtube: "eIho2S0ZahI" },
  { key: "a2", module: "subA", title: `Linguaggio del corpo ${run}`, youtube: "Ks-_Mh1QhMc" },
  { key: "b1", module: "subB", title: `Titoli che funzionano ${run}`, youtube: "qp0HIF3SfI4" },
] as const;
type VideoKey = (typeof VIDEOS)[number]["key"];

const modules = { root: "", subA: "", subB: "" };
const videoIds = {} as Record<VideoKey, string>;

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";

test.beforeAll(async () => {
  const supabase = createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const insertModule = async (title: string, parentId: string | null = null) =>
    (
      await supabase
        .from("modules")
        .insert({ title, parent_id: parentId })
        .select("id")
        .single()
        .throwOnError()
    ).data.id;
  modules.root = await insertModule(names.root);
  modules.subA = await insertModule(names.subA, modules.root);
  modules.subB = await insertModule(names.subB, modules.root);

  // Uno alla volta: la posizione la dà il database, nell'ordine di inserimento.
  for (const video of VIDEOS) {
    const { data } = await supabase
      .from("videos")
      .insert({
        module_id: modules[video.module],
        title: video.title,
        youtube_id: video.youtube,
        status: "published",
        duration_seconds: 600,
      })
      .select("id")
      .single()
      .throwOnError();
    videoIds[video.key] = data.id;
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("phone", E2E_ACTIVE_CLIENTS.learner)
    .single()
    .throwOnError();
  await supabase
    .from("module_access")
    .insert({ client_id: client.id, module_id: modules.root })
    .throwOnError();

  // Visti il primo video diretto e tutto il primo sottomodulo.
  const learner = createClient<Database>(
    url(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  await learner.auth.signInWithPassword({ email: E2E_USERS.learner.email, password: E2E_PASSWORD });
  for (const key of ["intro1", "a1", "a2"] as const) {
    await learner
      .rpc("save_video_progress", { p_video_id: videoIds[key], p_position: 590, p_duration: 600 })
      .throwOnError();
  }
});

const contents = (page: Page) => page.getByRole("region", { name: "Contenuti" });
const section = (page: Page, name: string | RegExp) => contents(page).getByRole("region", { name });

test("un modulo con video diretti e due sottomoduli mostra tre sezioni, ogni video una volta", async ({
  page,
}) => {
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto(`/app/video/${modules.root}`);
  await expect(page.getByRole("heading", { level: 1, name: names.root })).toBeVisible();

  // Riepilogo dell'intero modulo.
  await expect(page.getByRole("region", { name: "3 di 5 video visti" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");

  // Tre sezioni nell'ordine dell'admin; il sottomodulo completato parte chiuso.
  const sections = contents(page).getByRole("region");
  await expect(sections).toHaveCount(3);
  await expect(sections.nth(0)).toContainText("Introduzione");
  await expect(sections.nth(0)).toContainText("2 video · 1 di 2 visti");
  await expect(sections.nth(1)).toContainText("Sottomodulo 1");
  await expect(sections.nth(1)).toContainText("2 video · completato");
  await expect(sections.nth(2)).toContainText("Sottomodulo 2");
  await expect(section(page, /Introduzione/).getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(section(page, new RegExp(names.subA)).getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "false",
  );

  // Ogni video compare una volta sola, dentro la sua sezione.
  const links = contents(page).locator('a[href^="/app/video/guarda/"]');
  await expect(links).toHaveCount(VIDEOS.length);
  for (const video of VIDEOS) {
    await expect(
      contents(page).locator(`a[href="/app/video/guarda/${videoIds[video.key]}"]`),
    ).toHaveCount(1);
  }
  await expect(
    section(page, new RegExp(names.subB)).locator(`a[href="/app/video/guarda/${videoIds.b1}"]`),
  ).toHaveCount(1);

  // Il prossimo da guardare è evidenziato.
  await expect(
    contents(page).getByRole("link", { name: new RegExp(VIDEOS[1].title) }),
  ).toContainText("Prossimo da guardare");

  // Lo stato aperta/chiusa resta dopo un ricaricamento.
  const subAButton = section(page, new RegExp(names.subA)).getByRole("button");
  await subAButton.click();
  await expect(subAButton).toHaveAttribute("aria-expanded", "true");
  await expect(
    section(page, new RegExp(names.subA)).getByRole("link", { name: new RegExp(VIDEOS[2].title) }),
  ).toContainText("Visto · 10:00");
  await page.reload();
  await expect(section(page, new RegExp(names.subA)).getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("Da guardare nasconde la sezione completata e i video visti", async ({ page }) => {
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto(`/app/video/${modules.root}`);
  await page.getByRole("link", { name: "Da guardare · 2" }).click();
  await expect(page.getByRole("link", { name: "Da guardare · 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const sections = contents(page).getByRole("region");
  await expect(sections).toHaveCount(2);
  await expect(section(page, new RegExp(names.subA))).toHaveCount(0);
  await expect(contents(page).locator('a[href^="/app/video/guarda/"]')).toHaveCount(2);
  await expect(contents(page).getByRole("link", { name: new RegExp(VIDEOS[0].title) })).toHaveCount(
    0,
  );
});

test("Continua da qui apre il primo video non visto e l'ancora apre il sottomodulo", async ({
  page,
}) => {
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto(`/app/video/${modules.root}`);
  const resume = page.getByRole("link", { name: /Continua da qui/ });
  await expect(resume).toContainText(VIDEOS[1].title);
  await resume.click();
  await expect(page).toHaveURL(new RegExp(`/app/video/guarda/${videoIds.intro2}$`));

  // Il sottomodulo nel percorso porta alla sua sezione, aperta. Su desktop il percorso
  // non mostra il sottomodulo (c'è l'elenco a lato), quindi si prova da smartphone.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/app/video/guarda/${videoIds.b1}`);
  await page
    .getByRole("navigation", { name: "Percorso di navigazione" })
    .getByRole("link", { name: names.subB })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/app/video/${modules.root}#sottomodulo-e2e-scrivere-per-vendere-${run}$`),
  );
  await expect(section(page, new RegExp(names.subB)).getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "true",
  );

  // Il vecchio indirizzo del sottomodulo porta alla sezione e la apre, anche se completata.
  await page.evaluate(() => window.sessionStorage.clear());
  await page.goto(`/app/video/${modules.subA}`);
  await expect(page).toHaveURL(new RegExp(`/app/video/${modules.root}#sottomodulo-`));
  await expect(section(page, new RegExp(names.subA)).getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});
