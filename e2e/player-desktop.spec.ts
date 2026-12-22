import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_USERS } from "./users";

// Pagina di riproduzione su desktop (V-04): player grande, elenco a sezioni, schermo ampio.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  root: `${E2E_MODULE_PREFIX}Player ${run}`,
  sub: `${E2E_MODULE_PREFIX}Parlare chiaro ${run}`,
};
const VIDEOS = [
  { key: "intro1", module: "root", title: `Benvenuto nel modulo ${run}`, youtube: "aqz-KE-bpKQ" },
  { key: "intro2", module: "root", title: `Il tuo obiettivo ${run}`, youtube: "jNQXAC9IVRw" },
  { key: "sub1", module: "sub", title: `La voce giusta ${run}`, youtube: "eIho2S0ZahI" },
] as const;
type VideoKey = (typeof VIDEOS)[number]["key"];
const modules = { root: "", sub: "" };
const ids = {} as Record<VideoKey, string>;

test.beforeAll(async () => {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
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
  modules.sub = await insertModule(names.sub, modules.root);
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
    ids[video.key] = data.id;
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
});

async function openVideo(page: Page, key: VideoKey) {
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  await page.goto(`/app/video/guarda/${ids[key]}`);
}

const player = (page: Page, key: VideoKey) =>
  page.getByRole("region", { name: `Video: ${VIDEOS.find((video) => video.key === key)!.title}` });
const playlist = (page: Page) => page.getByRole("region", { name: names.root, exact: true });

test.describe("desktop 1920×1080", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("player grande ed elenco del modulo a lato, diviso in sezioni", async ({ page }) => {
    await openVideo(page, "intro2");
    const [playerBox, listBox] = await Promise.all([
      player(page, "intro2").boundingBox(),
      playlist(page).boundingBox(),
    ]);
    expect(playerBox!.width).toBeGreaterThanOrEqual(1000);
    expect(Math.round(playerBox!.height)).toBe(Math.round((playerBox!.width * 9) / 16));
    expect(Math.round(listBox!.width)).toBe(380);
    expect(listBox!.x).toBeGreaterThan(playerBox!.x + playerBox!.width);

    // Percorso senza sottomodulo e posizione nella sezione.
    await expect(
      page.getByRole("navigation", { name: "Percorso di navigazione" }).getByRole("listitem"),
    ).toHaveCount(3);
    await expect(page.getByText("Introduzione · video 2 di 2")).toBeVisible();

    // Sezioni come nella pagina del modulo, ogni video una volta, quello in riproduzione segnato.
    await expect(
      playlist(page).getByRole("region", { name: "Introduzione", exact: true }),
    ).toContainText("0 di 2");
    await expect(
      playlist(page).getByRole("region", { name: `Sottomodulo 1 · ${names.sub}`, exact: true }),
    ).toContainText(VIDEOS[2].title);
    for (const video of VIDEOS) {
      await expect(
        playlist(page).locator(`a[href="/app/video/guarda/${ids[video.key]}"]`),
      ).toHaveCount(1);
    }
    const current = playlist(page).locator('[aria-current="true"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("href", `/app/video/guarda/${ids.intro2}`);
    await expect(current).toContainText("In riproduzione");
  });

  test("Schermo ampio mette l'elenco sotto il player e resta dopo un ricaricamento", async ({
    page,
  }) => {
    await openVideo(page, "sub1");
    await expect(page.getByText(`${names.sub} · video 1 di 1`)).toBeVisible();
    await page.getByRole("button", { name: "Schermo ampio" }).click();
    await expect(page.getByRole("button", { name: "Mostra elenco a lato" })).toBeVisible();

    const below = async () => {
      const [playerBox, listBox] = await Promise.all([
        player(page, "sub1").boundingBox(),
        playlist(page).boundingBox(),
      ]);
      return listBox!.y > playerBox!.y + playerBox!.height && listBox!.width > 1000;
    };
    await expect.poll(below).toBe(true);

    await page.reload();
    await expect(page.getByRole("button", { name: "Mostra elenco a lato" })).toBeVisible();
    await expect.poll(below).toBe(true);

    // Si torna all'elenco a lato.
    await page.getByRole("button", { name: "Mostra elenco a lato" }).click();
    await expect(page.getByRole("button", { name: "Schermo ampio" })).toBeVisible();
    expect(Math.round((await playlist(page).boundingBox())!.width)).toBe(380);
  });
});

test.describe("smartphone 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("la pagina resta quella di prima", async ({ page }) => {
    await openVideo(page, "sub1");
    // Percorso con il sottomodulo, elenco semplice, niente elenco a sezioni né schermo ampio.
    await expect(
      page.getByRole("navigation", { name: "Percorso di navigazione" }).getByRole("listitem"),
    ).toHaveCount(4);
    await expect(page.getByRole("heading", { name: "In questo modulo" })).toBeVisible();
    await expect(playlist(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Schermo ampio" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const playerBox = (await player(page, "sub1").boundingBox())!;
    expect(Math.round(playerBox.width)).toBe(390 - 32);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBe(0);
  });
});
