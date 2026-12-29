import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import { login, secretDb } from "./helpers";
import {
  decryptPush,
  E2E_PUSH_GONE,
  fakeDeviceKeys,
  pushEndpoint,
  receivedPushes,
} from "./push-service";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_USERS } from "./users";

// Notifiche push (NT-01…NT-03, A-10 punto 9): attivazione dal Profilo, push di un messaggio
// senza il testo, modulo sbloccato e "Avvisa i clienti". Il servizio push è quello finto di
// global-setup: il test decifra quello che il server dell'app ha mandato.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const device = fakeDeviceKeys();
const endpointId = `pia-${run}`;
const secret = `Messaggio riservato per Pia ${run}`;
const moduleTitle = `${E2E_MODULE_PREFIX}Push ${run}`;
const moduleTitle2 = `${E2E_MODULE_PREFIX}Push bis ${run}`;
const ids = { user: "", client: "", chat: "", module: "", module2: "" };

type Push = { title: string; body: string; url: string; tag: string };

/** Le push arrivate al dispositivo finto di Pia, decifrate. */
async function pushesFor(count: number): Promise<Push[]> {
  let bodies: string[] = [];
  await expect
    .poll(async () => (bodies = await receivedPushes(endpointId)).length, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(count);
  return bodies.map((body) => JSON.parse(decryptPush(body, device)) as Push);
}

/**
 * Il browser dei test non si iscrive a un servizio push vero: PushManager restituisce
 * un'iscrizione con l'endpoint del servizio finto e le chiavi del dispositivo di prova.
 * Chromium senza finestra nega sempre il permesso delle notifiche: qui risulta concesso.
 */
async function withFakePushManager(context: BrowserContext) {
  await context.addInitScript(
    ({ endpoint, p256dh, auth }) => {
      const KEY = "e2e-push-iscritto";
      Object.defineProperty(Notification, "permission", { get: () => "granted" });
      Notification.requestPermission = async () => "granted";
      const subscription = () => ({
        endpoint,
        expirationTime: null,
        toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh, auth } }),
        unsubscribe: async () => {
          localStorage.removeItem(KEY);
          return true;
        },
      });
      PushManager.prototype.subscribe = async function () {
        localStorage.setItem(KEY, "1");
        return subscription() as unknown as PushSubscription;
      };
      PushManager.prototype.getSubscription = async function () {
        return (localStorage.getItem(KEY) ? subscription() : null) as PushSubscription | null;
      };
    },
    { endpoint: pushEndpoint(endpointId), p256dh: device.p256dh, auth: device.authSecret },
  );
}

async function openAdmin(page: Page) {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
}

test.beforeAll(async () => {
  const db = secretDb();
  const client = (
    await db
      .from("clients")
      .select("id, user_id")
      .eq("phone", E2E_ACTIVE_CLIENTS.pusher)
      .single()
      .throwOnError()
  ).data;
  ids.client = client.id;
  ids.user = client.user_id ?? "";
  const chat = (
    await db
      .from("conversations")
      .select("id")
      .eq("client_id", client.id)
      .eq("type", "coach")
      .single()
      .throwOnError()
  ).data;
  ids.chat = chat.id;
  const created = (
    await db.from("modules").insert({ title: moduleTitle }).select("id").single().throwOnError()
  ).data;
  ids.module = created.id;
  const second = (
    await db.from("modules").insert({ title: moduleTitle2 }).select("id").single().throwOnError()
  ).data;
  ids.module2 = second.id;
});

test("la cliente attiva le push dal Profilo e un messaggio arriva senza il testo", async ({
  browser,
  page,
}) => {
  const context = await browser.newContext();
  await withFakePushManager(context);
  const client = await context.newPage();
  await login(client, E2E_USERS.pusher.email);
  await expect(client).toHaveURL(/\/app\/bacheca$/);

  await client.goto("/app/profilo");
  const section = client.getByRole("region", { name: "Notifiche e app" });
  await expect(section.getByText("Notifiche spente su questo dispositivo.")).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Come installare l'app su un altro telefono" }),
  ).toHaveAttribute("href", "/app/installa");
  await section.getByRole("button", { name: "Attiva le notifiche" }).click();
  await expect(section.getByText("Attive su questo dispositivo")).toBeVisible();
  // Nome leggibile del dispositivo, mai lo user agent.
  await expect(section.getByText(/^Chrome su \w+ · dal \d+ \w+ \d{4}$/)).toBeVisible();

  const { data: saved } = await secretDb()
    .from("push_subscriptions")
    .select("user_id, device_name")
    .eq("endpoint", pushEndpoint(endpointId))
    .single();
  expect(saved?.user_id).toBe(ids.user);
  expect(saved?.device_name).toMatch(/^Chrome su /);

  // Subito dopo l'attivazione arriva la notifica di prova.
  const [test] = await pushesFor(1);
  expect(test).toMatchObject({ body: "Notifiche attive. Ti avviseremo qui.", url: "/app/bacheca" });

  // Dopo un nuovo caricamento il dispositivo risulta ancora attivo.
  await client.reload();
  await expect(section.getByText("Attive su questo dispositivo")).toBeVisible();

  // Il coach di riferimento scrive: la push dice solo che c'è un messaggio, e dove.
  await openAdmin(page);
  await page.goto(`/admin/chat/${ids.chat}`);
  const conversation = page.getByRole("region", { name: "Conversazione con Pia Test" });
  await conversation.getByLabel("Messaggio").fill(secret);
  await conversation.getByLabel("Messaggio").press("Enter");
  await expect(conversation.getByText(secret)).toBeVisible();

  const push = (await pushesFor(2))[1];
  expect(push).toMatchObject({
    body: "Nuovo messaggio in chat",
    url: `/app/chat/${ids.chat}`,
  });
  expect(push!.title.length).toBeGreaterThan(0);
  expect(JSON.stringify(push)).not.toContain(run);
  await context.close();
});

test("modulo sbloccato e nuovo video con «Avvisa i clienti» arrivano come push", async ({
  page,
}) => {
  // Un dispositivo che il servizio push dà per scaduto: il server lo toglie.
  await secretDb()
    .from("push_subscriptions")
    .insert({
      user_id: ids.user,
      endpoint: pushEndpoint(E2E_PUSH_GONE),
      p256dh: device.p256dh,
      auth: device.authSecret,
    })
    .throwOnError();

  await openAdmin(page);
  await page.goto(`/admin/clienti/${ids.client}/moduli`);
  const toggle = page.getByRole("switch", { name: `Accesso al modulo ${moduleTitle}` });
  await toggle.click();
  await expect(toggle).toBeChecked();

  const unlocked = await pushesFor(3);
  expect(unlocked[2]).toMatchObject({
    body: `Nuovo modulo sbloccato: ${moduleTitle}`,
    url: `/app/video/${ids.module}`,
  });
  await expect
    .poll(
      async () =>
        (
          await secretDb()
            .from("push_subscriptions")
            .select("id", { count: "exact", head: true })
            .eq("endpoint", pushEndpoint(E2E_PUSH_GONE))
        ).count,
      { timeout: 15_000 },
    )
    .toBe(0);

  // "Avvisa i clienti": la modale dice quanti clienti vedono il modulo.
  await page.goto("/admin/video");
  await page.getByRole("link", { name: new RegExp(moduleTitle) }).click();
  await expect(page.getByRole("heading", { level: 2, name: moduleTitle })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Aggiungi video" });
  await expect(async () => {
    await page.getByRole("button", { name: "Aggiungi video" }).first().click();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  await dialog.getByLabel("Link del video YouTube").fill("https://youtu.be/pushVideo01");
  await expect(dialog.getByText("Video trovato e riproducibile nell'app")).toBeVisible();
  const notify = dialog.getByRole("checkbox", { name: "Avvisa i clienti" });
  await expect(notify).not.toBeChecked();
  await expect(
    dialog.getByText(/^Invia una notifica al cliente che vede questo modulo\./),
  ).toBeVisible();
  await notify.check();
  await dialog.getByRole("button", { name: "Pubblica" }).click();
  await expect(dialog).toBeHidden();

  const { data: video } = await secretDb()
    .from("videos")
    .select("id")
    .eq("module_id", ids.module)
    .single();
  const pushes = await pushesFor(4);
  expect(pushes[3]).toMatchObject({
    body: `Nuovo video disponibile in ${moduleTitle}`,
    url: `/app/video/guarda/${video?.id}`,
  });
});

test("con «Nuovi video» spento la push del video non parte, le altre sì", async ({
  browser,
  page,
}) => {
  const context = await browser.newContext();
  await withFakePushManager(context);
  const client = await context.newPage();
  await login(client, E2E_USERS.pusher.email);
  await expect(client).toHaveURL(/\/app\/bacheca$/);
  await client.goto("/app/profilo");
  const section = client.getByRole("region", { name: "Notifiche e app" });
  const newVideos = section.getByRole("switch", { name: "Nuovi video" });
  await expect(newVideos).toBeChecked();
  await newVideos.click();
  await expect(newVideos).not.toBeChecked();
  await expect
    .poll(async () => {
      const { data } = await secretDb()
        .from("notification_preferences")
        .select("new_videos")
        .eq("user_id", ids.user)
        .maybeSingle();
      return data?.new_videos;
    })
    .toBe(false);
  await context.close();

  try {
    const before = (await receivedPushes(endpointId)).length;
    // Un nuovo video per Pia, poi un modulo sbloccato: partono insieme, arriva solo il modulo.
    await secretDb()
      .from("notifications")
      .insert({ user_id: ids.user, type: "new_video", link: `video/${ids.module}` })
      .throwOnError();
    await openAdmin(page);
    await page.goto(`/admin/clienti/${ids.client}/moduli`);
    const toggle = page.getByRole("switch", { name: `Accesso al modulo ${moduleTitle2}` });
    await toggle.click();
    await expect(toggle).toBeChecked();

    const pushes = await pushesFor(before + 1);
    expect(pushes.at(-1)).toMatchObject({ body: `Nuovo modulo sbloccato: ${moduleTitle2}` });
    // Il servizio ha già preso tutte e due le notifiche: quella del video non arriva.
    await page.waitForTimeout(2000);
    const after = (await receivedPushes(endpointId)).map(
      (body) => (JSON.parse(decryptPush(body, device)) as Push).body,
    );
    expect(after).toHaveLength(before + 1);
    expect(after.filter((body) => body.startsWith("Nuovo video"))).toHaveLength(
      pushes.slice(0, before).filter((push) => push.body.startsWith("Nuovo video")).length,
    );
  } finally {
    await secretDb().from("notification_preferences").delete().eq("user_id", ids.user);
  }
});

test("la cliente vede le notifiche nella campanella e spegne le push", async ({ browser }) => {
  const context = await browser.newContext();
  await withFakePushManager(context);
  const client = await context.newPage();
  await login(client, E2E_USERS.pusher.email);
  await expect(client).toHaveURL(/\/app\/bacheca$/);

  const bell = client.getByRole("button", { name: /^Notifiche, \d+ da leggere/ });
  await bell.filter({ visible: true }).click();
  const menu = client.getByRole("menu");
  await expect(
    menu.getByRole("menuitem", { name: new RegExp(`Nuovo video disponibile in ${moduleTitle}`) }),
  ).toBeVisible();
  await expect(
    menu.getByRole("menuitem", { name: new RegExp(`Nuovo modulo sbloccato: ${moduleTitle}`) }),
  ).toHaveAttribute("href", `/app/video/${ids.module}`);
  await client.keyboard.press("Escape");

  // Un dispositivo nuovo parte spento: lo riattiva e poi lo spegne.
  await client.goto("/app/profilo");
  const section = client.getByRole("region", { name: "Notifiche e app" });
  await section.getByRole("button", { name: "Attiva le notifiche" }).click();
  await expect(section.getByText("Attive su questo dispositivo")).toBeVisible();
  await section.getByRole("button", { name: "Disattiva" }).click();
  await expect(section.getByText("Notifiche spente su questo dispositivo.")).toBeVisible();
  const { count } = await secretDb()
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ids.user);
  expect(count).toBe(0);
  await context.close();
});
