import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type Browser, expect, type Page, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_PASSWORD, E2E_USERS } from "./users";

// Chat in tempo reale (C-04…C-06, NT, H-01): online, "sta scrivendo", Letto, notifiche senza
// testo, chat silenziata, segnalazione allo staff, risposta rapida in Home e una chat diretta
// tra due clienti che lo staff non legge nemmeno chiamando l'API.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const texts = {
  first: `Wanda, hai visto il nuovo modulo? ${run}`,
  quickReply: `Sì, lo guardo stasera ${run}`,
  second: `Perfetto, poi dimmi ${run}`,
  muted: `Messaggio a chat silenziata ${run}`,
  secret: `Segreto tra clienti ${run}`,
  reason: `Messaggi fuori tema ${run}`,
};

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";

/** Database dei test con la chiave segreta: solo per controllare lo stato. */
function db() {
  return createClient<Database>(url(), process.env.SUPABASE_SECRET_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Un utente come lo vede il browser: chiave pubblica e password, nient'altro. */
async function signIn(email: string): Promise<{ api: SupabaseClient<Database>; id: string }> {
  const api = createClient<Database>(
    url(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await api.auth.signInWithPassword({ email, password: E2E_PASSWORD });
  if (error || !data.user) throw new Error(`Accesso di ${email} non riuscito`);
  return { api, id: data.user.id };
}

async function openAs(browser: Browser, email: string, area: RegExp): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, email);
  await expect(page).toHaveURL(area);
  return page;
}

function chatList(page: Page) {
  return page.getByRole("navigation", { name: "Conversazioni" });
}

async function unreadChatNotifications(userId: string, conversationId: string) {
  const { count } = await db()
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("type", "chat_message")
    .eq("link", `chat/${conversationId}`)
    .is("read_at", null)
    .throwOnError();
  return count ?? 0;
}

let coachChatId = "";
let directChatId = "";

test("tempo reale: Home, notifica senza testo, online, sta scrivendo e Letto", async ({
  browser,
}) => {
  const client = await openAs(browser, E2E_USERS.watcher.email, /\/app$/);
  const coach = await openAs(browser, E2E_USERS.admin.email, /\/admin\/clienti$/);

  // Prima del primo messaggio la Home lo dice.
  const card = client.getByRole("region", { name: "Ultimo messaggio dai coach" });
  await expect(card.getByText(/Ancora nessun messaggio dai coach/)).toBeVisible();

  await coach.goto("/admin/chat");
  await chatList(coach)
    .getByRole("link", { name: /Wanda Test/ })
    .click();
  await expect(coach).toHaveURL(/\/admin\/chat\/[0-9a-f-]{36}$/);
  coachChatId = new URL(coach.url()).pathname.split("/").pop() ?? "";
  const coachConversation = coach.getByRole("region", { name: "Conversazione con Wanda Test" });
  await coachConversation.getByLabel("Messaggio").fill(texts.first);
  await coachConversation.getByLabel("Messaggio").press("Enter");
  await expect(coachConversation.getByText(texts.first)).toBeVisible();

  // Il messaggio arriva in Home senza ricaricare, e la campanella si accende senza il testo.
  await expect(card.getByText(texts.first)).toBeVisible({ timeout: 15_000 });
  const bell = client.getByRole("button", { name: /^Notifiche, 1 da leggere/ });
  await expect(bell.first()).toBeAttached({ timeout: 15_000 });
  await bell.filter({ visible: true }).click();
  const menu = client.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: /Nuovo messaggio in chat/ })).toBeVisible();
  await expect(menu).not.toContainText(texts.first);
  await client.keyboard.press("Escape");

  // Risposta rapida dalla Home: arriva al coach.
  await card.getByLabel("Messaggio").fill(texts.quickReply);
  await card.getByLabel("Messaggio").press("Enter");
  await expect(card.getByText("Risposta inviata.")).toBeVisible();
  await expect(coachConversation.getByText(texts.quickReply)).toBeVisible({ timeout: 15_000 });

  // Aprire la chat segna come letta anche la notifica.
  await card.getByRole("link", { name: "Apri la chat" }).click();
  const clientConversation = client.getByRole("region", { name: "Conversazione con Ada Test" });
  await expect(clientConversation.getByText(texts.first)).toBeVisible();
  await expect(client.getByRole("button", { name: "Notifiche", exact: true }).first()).toBeAttached(
    { timeout: 15_000 },
  );

  // Online: ognuno vede l'altra persona online, solo mentre è in chat.
  await expect(clientConversation.getByText(/· online$/)).toBeVisible({ timeout: 15_000 });
  await expect(coachConversation.getByText(/· online$/)).toBeVisible({ timeout: 15_000 });

  // "Sta scrivendo" mentre il coach scrive; poi il messaggio, e la spunta Letto dall'altra parte.
  await coachConversation.getByLabel("Messaggio").pressSequentially("Perfetto");
  await expect(clientConversation.getByText("Ada sta scrivendo…")).toBeVisible({
    timeout: 15_000,
  });
  await coachConversation.getByLabel("Messaggio").fill(texts.second);
  await coachConversation.getByLabel("Messaggio").press("Enter");
  await expect(clientConversation.getByText(texts.second)).toBeVisible({ timeout: 15_000 });
  await expect(clientConversation.getByText("Ada sta scrivendo…")).toHaveCount(0);
  await expect(coachConversation.getByText(/· Letto$/)).toBeVisible({ timeout: 15_000 });

  // Lasciata la chat, il coach non vede più la cliente online.
  await client.goto("/app");
  await expect(coachConversation.getByText(/· online$/)).toHaveCount(0, { timeout: 15_000 });

  await client.context().close();
  await coach.context().close();
});

test("chat silenziata: nessuna notifica e nessun badge", async ({ page }) => {
  expect(coachChatId).not.toBe("");
  const client = await signIn(E2E_USERS.watcher.email);
  const coach = await signIn(E2E_USERS.admin.email);

  await login(page, E2E_USERS.watcher.email);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto(`/app/chat/${coachChatId}`);
  const conversation = page.getByRole("region", { name: "Conversazione con Ada Test" });
  await conversation.getByRole("button", { name: "Altre azioni" }).click();
  await page.getByRole("menuitem", { name: "Silenzia la chat" }).click();
  await expect(page.getByText("Chat silenziata: non riceverai notifiche.")).toBeVisible();
  await expect(chatList(page).getByRole("link", { name: /chat silenziata/ })).toBeVisible();
  await page.goto("/app");

  // Il coach scrive: nessuna notifica e il menu non conta la chat.
  await coach.api
    .from("messages")
    .insert({ conversation_id: coachChatId, sender_id: coach.id, body: texts.muted })
    .throwOnError();
  await page.waitForTimeout(2_000);
  expect(await unreadChatNotifications(client.id, coachChatId)).toBe(0);
  expect((await client.api.rpc("chat_unread_count").throwOnError()).data).toBe(0);
  await expect(page.getByRole("button", { name: "Notifiche", exact: true }).first()).toBeAttached();

  // Riattivata, il messaggio successivo notifica.
  await page.goto(`/app/chat/${coachChatId}`);
  await conversation.getByRole("button", { name: "Altre azioni" }).click();
  await page.getByRole("menuitem", { name: "Riattiva le notifiche" }).click();
  await expect(page.getByText("Notifiche della chat riattivate.")).toBeVisible();
  await page.goto("/app");
  await coach.api
    .from("messages")
    .insert({ conversation_id: coachChatId, sender_id: coach.id, body: `${texts.muted} 2` })
    .throwOnError();
  await expect
    .poll(() => unreadChatNotifications(client.id, coachChatId), { timeout: 10_000 })
    .toBe(1);
});

test("un coach non legge una chat diretta tra due clienti, nemmeno con l'API", async () => {
  const wanda = await signIn(E2E_USERS.watcher.email);
  const vera = await signIn(E2E_USERS.viewer.email);

  directChatId = (await wanda.api.rpc("start_direct_chat", { user_id: vera.id }).throwOnError())
    .data;
  expect(directChatId).toMatch(/^[0-9a-f-]{36}$/);
  await wanda.api
    .from("messages")
    .insert({ conversation_id: directChatId, sender_id: wanda.id, body: texts.secret })
    .throwOnError();
  const filePath = `${directChatId}/${wanda.id}/${crypto.randomUUID()}.pdf`;
  await wanda.api.storage
    .from("chat-attachments")
    .upload(filePath, new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" }), {
      contentType: "application/pdf",
    })
    .then(({ error }) => expect(error).toBeNull());
  // Vera, che ne fa parte, la legge.
  const own = await vera.api.rpc("chat_messages", { p_conversation_id: directChatId });
  expect(own.data?.map((message) => message.body)).toContain(texts.secret);

  // Controllo positivo: chi ne fa parte entra nel canale privato e riceve i messaggi.
  await vera.api.realtime.setAuth();
  const memberJoined = await new Promise<string>((resolve) => {
    vera.api
      .channel(`chat:${directChatId}`, { config: { private: true } })
      .subscribe((status) => resolve(status));
  });
  expect(memberJoined).toBe("SUBSCRIBED");
  const memberReceived: unknown[] = [];
  await new Promise<void>((resolve) => {
    vera.api
      .channel(`messaggi-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${directChatId}`,
        },
        (payload) => memberReceived.push(payload),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
      });
  });

  for (const email of [E2E_USERS.coach.email, E2E_USERS.admin.email]) {
    const staff = await signIn(email);

    const tables = await Promise.all([
      staff.api.from("messages").select("id, body").eq("conversation_id", directChatId),
      staff.api.from("conversations").select("id").eq("id", directChatId),
      staff.api.from("conversation_members").select("user_id").eq("conversation_id", directChatId),
    ]);
    for (const { data } of tables) expect(data ?? []).toHaveLength(0);

    const page = await staff.api.rpc("chat_messages", { p_conversation_id: directChatId });
    expect(page.data ?? []).toHaveLength(0);
    const single = await staff.api.rpc("my_conversations", { p_conversation_id: directChatId });
    expect(single.data ?? []).toHaveLength(0);
    const all = await staff.api.rpc("my_conversations");
    expect((all.data ?? []).map((row) => row.id)).not.toContain(directChatId);
    const found = await staff.api.rpc("search_chat_messages", { p_query: texts.secret });
    expect(found.data ?? []).toHaveLength(0);

    const listed = await staff.api.storage
      .from("chat-attachments")
      .list(`${directChatId}/${wanda.id}`);
    expect(listed.data ?? []).toHaveLength(0);
    const download = await staff.api.storage.from("chat-attachments").download(filePath);
    expect(download.data).toBeNull();
    const signed = await staff.api.storage.from("chat-attachments").createSignedUrl(filePath, 60);
    expect(signed.data).toBeNull();

    // Realtime: il canale privato della chat rifiuta, Postgres Changes non manda nulla.
    await staff.api.realtime.setAuth();
    const joined = await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve("NESSUNA_RISPOSTA"), 10_000);
      staff.api
        .channel(`chat:${directChatId}`, { config: { private: true } })
        .subscribe((status) => {
          clearTimeout(timer);
          resolve(status);
        });
    });
    expect(joined).not.toBe("SUBSCRIBED");

    const received: unknown[] = [];
    await new Promise<void>((resolve) => {
      staff.api
        .channel(`messaggi-${crypto.randomUUID()}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${directChatId}`,
          },
          (payload) => received.push(payload),
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") resolve();
        });
    });
    await wanda.api
      .from("messages")
      .insert({ conversation_id: directChatId, sender_id: wanda.id, body: `${texts.secret} 2` })
      .throwOnError();
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    expect(received).toHaveLength(0);

    await staff.api.removeAllChannels();
  }
  // Solo i due messaggi scritti dopo l'iscrizione: il primo può arrivare in ritardo.
  const later = memberReceived.filter(
    (payload) => (payload as { new: { body: string } }).new.body === `${texts.secret} 2`,
  );
  expect(later).toHaveLength(2);
  await vera.api.removeAllChannels();
});

test("segnalazione allo staff: arriva in campanella e in Segnalazioni, senza i messaggi", async ({
  browser,
}) => {
  expect(directChatId).not.toBe("");
  const client = await openAs(browser, E2E_USERS.watcher.email, /\/app$/);
  await client.goto(`/app/chat/${directChatId}`);
  const conversation = client.getByRole("region", { name: "Conversazione con Vera Test" });
  await expect(conversation.getByText(texts.secret).first()).toBeVisible();
  await conversation.getByRole("button", { name: "Altre azioni" }).click();
  await client.getByRole("menuitem", { name: "Segnala allo staff" }).click();
  const dialog = client.getByRole("dialog", { name: "Segnala la chat allo staff" });
  await dialog.getByLabel("Motivo (facoltativo)").fill(texts.reason);
  await dialog.getByRole("button", { name: "Invia la segnalazione" }).click();
  await expect(client.getByText("Segnalazione inviata allo staff.")).toBeVisible();

  const coach = await openAs(browser, E2E_USERS.admin.email, /\/admin\/clienti$/);
  const bell = coach.getByRole("button", { name: /^Notifiche, \d+ da leggere/ });
  await bell.filter({ visible: true }).click();
  await expect(
    coach.getByRole("menuitem", { name: /Nuova segnalazione di una chat/ }).first(),
  ).toBeVisible();
  await coach.keyboard.press("Escape");

  await coach.goto("/admin/chat");
  await chatList(coach)
    .getByRole("link", { name: /Segnalazioni.*1 segnalazione da gestire/ })
    .click();
  await expect(coach).toHaveURL(/\/admin\/chat\/segnalazioni$/);
  const report = coach.getByRole("article").filter({ hasText: texts.reason });
  await expect(report).toContainText("Segnalata da Wanda Test");
  await expect(report).toContainText("privata tra partecipanti");
  await expect(report).toContainText("Vera Test");
  await expect(coach.locator("main")).not.toContainText(texts.secret);

  await report.getByRole("button", { name: "Segna come gestita" }).click();
  await expect(coach.getByText("Segnalazione gestita.")).toBeVisible();
  await expect(coach.getByRole("heading", { name: "Gestite" })).toBeVisible();
  await expect(report).toContainText(/Gestita il/);

  // Le altre suite contano le notifiche di chi è nel team: questa non deve pesare.
  await db()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("type", "chat_report")
    .throwOnError();

  await client.context().close();
  await coach.context().close();
});
