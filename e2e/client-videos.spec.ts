import { createClient } from "@supabase/supabase-js";
import { expect, type Page, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_PASSWORD, E2E_USERS } from "./users";

// Moduli, sblocchi e avanzamento di una sola cliente: i passi dipendono l'uno dall'altro.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const names = {
  open: `${E2E_MODULE_PREFIX}Alimentazione ${run}`,
  sub: `${E2E_MODULE_PREFIX}Ricette ${run}`,
  locked: `${E2E_MODULE_PREFIX}Mindset ${run}`,
  first: `Colazione proteica ${run}`,
  second: `Overnight oats ${run}`,
  // Titolo e id di un video del modulo bloccato: non devono mai arrivare al browser.
  secret: `Segreto ${run} riservato`,
};
const SECRET_YOUTUBE_ID = `S3cr${run}xy`.slice(0, 11);
const ids = { open: "", sub: "", locked: "", first: "", second: "", secret: "", admin: "" };

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";

/** Database dei test con la chiave segreta: prepara i dati. */
function db() {
  return createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

test.beforeAll(async () => {
  const supabase = db();
  const insertModule = async (title: string, parentId: string | null = null) =>
    (
      await supabase
        .from("modules")
        .insert({ title, parent_id: parentId, description: `Descrizione di ${title}` })
        .select("id")
        .single()
        .throwOnError()
    ).data.id;
  ids.open = await insertModule(names.open);
  ids.sub = await insertModule(names.sub, ids.open);
  ids.locked = await insertModule(names.locked);

  const { data: videos } = await supabase
    .from("videos")
    .insert([
      {
        module_id: ids.sub,
        title: names.first,
        youtube_id: "dQw4w9WgXcQ",
        status: "published",
        duration_seconds: 600,
        // Nota formattata (Tiptap): un grassetto e un link sicuro.
        note: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Ricetta", marks: [{ type: "bold" }] },
                { type: "text", text: " completa: " },
                {
                  type: "text",
                  text: "la ricetta",
                  marks: [{ type: "link", attrs: { href: "https://esempio.it/ricetta" } }],
                },
              ],
            },
          ],
        },
      },
      {
        module_id: ids.sub,
        title: names.second,
        youtube_id: "jNQXAC9IVRw",
        status: "published",
        note: null,
      },
      {
        module_id: ids.locked,
        title: names.secret,
        youtube_id: SECRET_YOUTUBE_ID,
        status: "published",
        note: null,
      },
    ])
    .select("id, title")
    .throwOnError();
  const idOf = (title: string) => videos.find((video) => video.title === title)?.id ?? "";
  ids.first = idOf(names.first);
  ids.second = idOf(names.second);
  ids.secret = idOf(names.secret);

  const { data: client } = await supabase
    .from("clients")
    .select("id, coaches:client_coaches (coach_id)")
    .eq("phone", E2E_ACTIVE_CLIENTS.watcher)
    .single()
    .throwOnError();
  ids.admin = client.coaches[0]!.coach_id;
  await supabase
    .from("module_access")
    .insert({ client_id: client.id, module_id: ids.open })
    .throwOnError();
  // Video di benvenuto: uno solo in tutta l'app, lo vede chi non ha ancora aperto nessun video.
  // Anche ripetendo il test la cliente riparte senza video aperti.
  await supabase.from("video_views").delete().eq("client_id", client.id).throwOnError();
  await supabase.from("videos").update({ is_welcome: true }).eq("id", ids.first).throwOnError();
});

test.afterAll(async () => {
  if (ids.first) {
    await db().from("videos").update({ is_welcome: false }).eq("id", ids.first).throwOnError();
  }
});

/** Raccoglie il testo di tutte le risposte del server mentre si naviga. */
function recordResponses(page: Page): string[] {
  const bodies: string[] = [];
  page.on("response", async (response) => {
    if (!response.url().startsWith("http://localhost")) return;
    try {
      bodies.push(await response.text());
    } catch {
      // Risposte senza corpo (redirect, 204).
    }
  });
  return bodies;
}

test("la cliente vede solo i moduli sbloccati e i video bloccati non arrivano mai al browser", async ({
  page,
}) => {
  // Il percorso più lungo della suite: moduli, ricerca, indirizzi diretti e player.
  test.slow();
  const bodies = recordResponses(page);
  await login(page, E2E_USERS.watcher.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);

  await page
    .getByRole("navigation", { name: "Menu principale" })
    .first()
    .getByRole("link", { name: "Video" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Video" })).toBeVisible();

  // Modulo aperto con conteggi, modulo bloccato con lucchetto e link alla coach (V-01, V-03).
  const modules = page.getByRole("region", { name: "Moduli" });
  const openCard = modules.getByRole("link", { name: new RegExp(names.open) });
  await expect(openCard).toContainText("1 sottomodulo · 2 video");
  await expect(openCard).toContainText("2 nuovi");
  await expect(openCard).toContainText("0 di 2 visti");
  const lockedCard = modules.getByRole("listitem").filter({ hasText: names.locked });
  await expect(lockedCard).toContainText("Non incluso nel tuo percorso");
  const ask = lockedCard.getByRole("link", { name: /Chiedi come sbloccarlo/ });
  // Un solo coach di riferimento: il link apre la sua chat (V-03).
  await expect(ask).toHaveAttribute("href", new RegExp(`^/app/chat/coach\\?.*coach=${ids.admin}`));
  // Nessun video aperto: in cima c'è il video di benvenuto.
  const welcome = page.getByRole("region", { name: "Inizia da qui" });
  await expect(welcome.getByRole("link", { name: new RegExp(names.first) })).toHaveAttribute(
    "href",
    `/app/video/guarda/${ids.first}`,
  );
  await expect(page.getByRole("region", { name: "Ultimo aggiunto" })).toHaveCount(0);

  // Modulo con il sottomodulo come sezione aperta, i filtri e l'indirizzo del sottomodulo (V-02).
  await openCard.click();
  await expect(page.getByRole("heading", { level: 1, name: names.open })).toBeVisible();
  await expect(page.getByText(`Descrizione di ${names.open}`)).toBeVisible();
  await expect(
    page.getByRole("region", { name: new RegExp(names.sub) }).getByRole("button"),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Tutti · 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: "Da guardare · 2" })).toBeVisible();
  await page.goto(`/app/video/${ids.sub}`);
  await expect(page).toHaveURL(new RegExp(`/app/video/${ids.open}#sottomodulo-`));

  // Ricerca solo tra i video sbloccati (V-08).
  await page.goto(`/app/video?q=${encodeURIComponent("overnight")}`);
  await expect(page.getByRole("link", { name: new RegExp(names.second) })).toBeVisible();
  await page.goto(`/app/video?q=Segreto`);
  await expect(page.getByRole("heading", { name: "Nessun video per «Segreto»" })).toBeVisible();

  // Indirizzi diretti: il modulo bloccato mostra il lucchetto, il suo video "non trovato".
  await page.goto(`/app/video/${ids.locked}`);
  await expect(page.getByRole("heading", { level: 1, name: names.locked })).toBeVisible();
  await expect(page.getByText("Non incluso nel tuo percorso")).toBeVisible();
  await page.goto(`/app/video/guarda/${ids.secret}`);
  await expect(page.getByRole("heading", { name: "Video non trovato" })).toBeVisible();

  // Pagina di riproduzione (V-04).
  await page.goto(`/app/video/guarda/${ids.first}`);
  await expect(page.getByRole("heading", { level: 1, name: names.first })).toBeVisible();
  await expect(page.getByText("Nuovo").filter({ visible: true }).first()).toBeVisible();
  const recipe = page.getByRole("link", { name: "la ricetta" });
  await expect(recipe).toHaveAttribute("href", "https://esempio.it/ricetta");
  await expect(recipe).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByRole("link", { name: /Video successivo/ })).toHaveAttribute(
    "href",
    `/app/video/guarda/${ids.second}`,
  );
  await expect(
    page
      .locator(`iframe[src^="https://www.youtube-nocookie.com/embed/"]`)
      .or(page.getByText("Non riusciamo a caricare il video")),
  ).toBeVisible({ timeout: 15_000 });

  // Nessuna risposta contiene id o titolo del video del modulo bloccato (V-07).
  expect(bodies.length).toBeGreaterThan(10);
  for (const body of bodies) {
    expect(body).not.toContain(SECRET_YOUTUBE_ID);
    expect(body).not.toContain(names.secret);
  }
});

test("avanzamento: Riprendi nel player, spunta sui visti", async ({ page }) => {
  // Il player salva con la stessa funzione: qui la chiamiamo come farebbe lui.
  const watcher = createClient<Database>(
    url(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  await watcher.auth.signInWithPassword({ email: E2E_USERS.watcher.email, password: E2E_PASSWORD });
  await watcher
    .rpc("save_video_progress", { p_video_id: ids.first, p_position: 300, p_duration: 600 })
    .throwOnError();
  // Un video bloccato non si può segnare.
  const { error } = await watcher.rpc("save_video_progress", {
    p_video_id: ids.secret,
    p_position: 10,
    p_duration: 600,
  });
  expect(error?.code).toBe("P0002");

  await login(page, E2E_USERS.watcher.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  // "Continua a guardare" in cima alla pagina Video, al posto del benvenuto.
  await page.goto("/app/video");
  await expect(page.getByRole("region", { name: "Inizia da qui" })).toHaveCount(0);
  const resume = page.getByRole("region", { name: "Continua a guardare" });
  await expect(resume).toContainText(names.first);
  await expect(resume).toContainText("5 min rimasti");
  await expect(resume.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  await resume.getByRole("link", { name: new RegExp(names.first) }).click();
  await expect(page).toHaveURL(new RegExp(`/app/video/guarda/${ids.first}$`));
  await expect(page.getByText("Riprendi da 5:00")).toBeVisible();

  await watcher
    .rpc("save_video_progress", { p_video_id: ids.first, p_position: 560, p_duration: 600 })
    .throwOnError();
  await page.goto(`/app/video/${ids.open}?filtro=da-guardare`);
  await expect(page.getByRole("link", { name: "Da guardare · 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: new RegExp(names.first) })).toHaveCount(0);
  await page.getByRole("link", { name: "Tutti · 2" }).click();
  await expect(page.getByRole("link", { name: new RegExp(names.first) })).toContainText(
    "Visto · 10:00",
  );
});

test("la coach salva il suo cellulare dal Profilo", async ({ page }) => {
  await login(page, E2E_USERS.coach.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/profilo");
  await page.getByRole("textbox", { name: "Cellulare" }).fill("12");
  await page.getByRole("button", { name: "Salva il cellulare" }).click();
  await expect(page.getByText("Controlla il numero", { exact: false })).toBeVisible();
  await page.getByRole("textbox", { name: "Cellulare" }).fill("333 765 4321");
  await page.getByRole("button", { name: "Salva il cellulare" }).click();
  await expect(page.getByText("Cellulare aggiornato.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Cellulare" })).toHaveValue(/333/);
});
