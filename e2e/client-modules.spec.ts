import { randomInt } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_MODULE_PREFIX, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

// Moduli e sblocchi di un cliente creato qui: i passi dipendono l'uno dall'altro.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  welcome: `${E2E_MODULE_PREFIX}Benvenuto ${run}`,
  food: `${E2E_MODULE_PREFIX}Percorso ${run}`,
  basics: `${E2E_MODULE_PREFIX}Basi ${run}`,
  client: { first: "Mirta", last: `Moduli ${run}` },
};
const ids = { client: "", food: "", seenVideo: "" };

/** Accesso al database dei test con la chiave segreta: prepara i dati e controlla l'avanzamento. */
function db() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false } },
  );
}

test.beforeAll(async () => {
  const supabase = db();
  const admin = (
    await supabase
      .from("profiles")
      .select("id")
      .eq("email", E2E_USERS.admin.email)
      .single()
      .throwOnError()
  ).data;
  const client = (
    await supabase
      .from("clients")
      .insert({
        first_name: names.client.first,
        last_name: names.client.last,
        phone: `${E2E_PHONE_PREFIX}${randomInt(1_000_000, 9_999_999)}`,
        coach_id: admin.id,
      })
      .select("id")
      .single()
      .throwOnError()
  ).data;
  ids.client = client.id;

  const welcome = (
    await supabase
      .from("modules")
      .insert({ title: names.welcome, always_included: true })
      .select("id")
      .single()
      .throwOnError()
  ).data;
  const food = (
    await supabase
      .from("modules")
      .insert({ title: names.food })
      .select("id")
      .single()
      .throwOnError()
  ).data;
  ids.food = food.id;
  const basics = (
    await supabase
      .from("modules")
      .insert({ title: names.basics, parent_id: food.id })
      .select("id")
      .single()
      .throwOnError()
  ).data;
  const videos = (
    await supabase
      .from("videos")
      .insert([
        { module_id: welcome.id, title: "Ciao", youtube_id: "aaaaaaaaaaa", status: "published" },
        { module_id: basics.id, title: "Basi 1", youtube_id: "bbbbbbbbbbb", status: "published" },
        { module_id: basics.id, title: "Basi 2", youtube_id: "ccccccccccc", status: "published" },
      ])
      .select("id, title")
      .throwOnError()
  ).data;
  ids.seenVideo = videos.find((video) => video.title === "Basi 1")?.id ?? "";
  // Un video già visto: il player lato cliente non c'è ancora, lo scrive il test.
  await supabase
    .from("video_views")
    .insert({ client_id: ids.client, video_id: ids.seenVideo, completed: true })
    .throwOnError();
});

function moduleItem(page: Page, title: string) {
  return page.getByRole("listitem").filter({
    has: page.getByRole("heading", { level: 3, name: title, exact: true }),
  });
}

function foodSwitch(page: Page) {
  return page.getByRole("switch", { name: `Accesso al modulo ${names.food}` });
}

async function openModulesTab(page: Page) {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto(`/admin/clienti/${ids.client}`);
  await page.getByRole("link", { name: "Moduli e avanzamento" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/clienti/${ids.client}/moduli$`));
  await expect(
    page.getByRole("heading", { level: 2, name: "Moduli video e avanzamento" }),
  ).toBeVisible();
}

test("la coach sblocca e blocca un modulo: va nello storico e l'avanzamento resta", async ({
  page,
}) => {
  await openModulesTab(page);

  // "Sempre incluso" senza interruttore.
  const welcome = moduleItem(page, names.welcome);
  await expect(welcome.getByText("Sempre incluso")).toBeVisible();
  await expect(welcome.getByRole("switch")).toHaveCount(0);

  const food = moduleItem(page, names.food);
  await expect(foodSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expect(food).toContainText("Bloccato · 2 video");

  await foodSwitch(page).click();
  await expect(page.getByText(`Modulo «${names.food}» sbloccato.`)).toBeVisible();
  await expect(foodSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expect(food).toContainText("Sbloccato il");
  await expect(food).toContainText("1 di 2 visti");
  await expect(
    food.getByRole("progressbar", { name: `Avanzamento di ${names.basics}` }),
  ).toHaveAttribute("aria-valuenow", "50");

  await foodSwitch(page).click();
  await expect(page.getByText(`Modulo «${names.food}» bloccato.`)).toBeVisible();
  await expect(foodSwitch(page)).toHaveAttribute("aria-checked", "false");
  // Bloccare di nuovo non cancella l'avanzamento (A-07).
  const views = (
    await db().from("video_views").select("completed").eq("client_id", ids.client).throwOnError()
  ).data;
  expect(views).toEqual([{ completed: true }]);

  await foodSwitch(page).click();
  await expect(foodSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expect(food).toContainText("1 di 2 visti");

  // Storico del percorso nel tab Dettaglio (ST-02).
  await page.getByRole("link", { name: "Dettaglio" }).click();
  const history = page.getByRole("region", { name: "Storico del percorso" });
  await expect(history.getByText(`Modulo «${names.food}» sbloccato`)).toHaveCount(2);
  await expect(history.getByText(`Modulo «${names.food}» bloccato`)).toHaveCount(1);
  await expect(history).toContainText(E2E_USERS.coach.firstName);
});

test("Sblocca tutti apre ogni modulo e l'elenco clienti mostra moduli e video visti", async ({
  page,
}) => {
  await db().from("module_access").delete().eq("client_id", ids.client);
  await openModulesTab(page);

  await expect(foodSwitch(page)).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Sblocca tutti" }).click();
  await expect(page.getByText(/Sbloccat[oi] \d+ modul[oi]\./)).toBeVisible();
  for (const toggle of await page.getByRole("switch").all()) {
    await expect(toggle).toHaveAttribute("aria-checked", "true");
  }
  await expect(page.getByRole("button", { name: "Sblocca tutti" })).toBeDisabled();

  // Elenco clienti: tutti i moduli aperti e una percentuale di video visti.
  await page.goto("/admin/clienti");
  const row = page
    .getByRole("row")
    .filter({ hasText: `${names.client.first} ${names.client.last}` });
  await expect(row).toBeVisible();
  const cells = row.getByRole("cell");
  const modules = (await cells.nth(4).innerText()).trim();
  expect(modules).toMatch(/^(\d+) di \1$/);
  await expect(cells.nth(5)).toHaveText(/^\d+\s?%$/);
});
