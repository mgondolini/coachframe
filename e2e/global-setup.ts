import { execFileSync } from "node:child_process";
import { createServer } from "node:http";

import { createClient } from "@supabase/supabase-js";

import { startFakePushService } from "./push-service";
import {
  E2E_ACTIVE_CLIENTS,
  E2E_BUSY_COACH_CLIENT_PHONE,
  E2E_INVITE_EMAIL_DOMAIN,
  E2E_MODULE_PREFIX,
  E2E_OEMBED_PORT,
  E2E_PRIVATE_VIDEO_ID,
  E2E_REMOVED_VIDEO_ID,
  E2E_PASSWORD,
  E2E_PHONE_PREFIX,
  E2E_TEAM_COACHES,
  E2E_USERS,
} from "./users";

/**
 * Prepara gli utenti dei test: l'admin con lo script create-admin (lo stesso della produzione),
 * cliente e cliente disattivato con la secret key. Rieseguibile: ricrea gli utenti ogni volta.
 */
export default async function globalSetup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("Per i test e2e servono NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.");
  }
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
    throw new Error(`I test e2e girano solo su Supabase locale, non su ${url}.`);
  }

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Toglie clienti e utenti dei test rimasti da un giro precedente.
  await supabase.from("clients").delete().like("phone", `${E2E_PHONE_PREFIX}%`);
  await supabase.from("staff_invites").delete().like("phone", `${E2E_PHONE_PREFIX}%`);
  // Moduli dei test: prima i video, poi i sottomoduli, poi i moduli principali.
  const { data: testModules } = await supabase
    .from("modules")
    .select("id, parent_id")
    .like("title", `${E2E_MODULE_PREFIX}%`);
  const moduleIds = (testModules ?? []).map((row) => row.id);
  if (moduleIds.length > 0) {
    await supabase.from("videos").delete().in("module_id", moduleIds);
    const { data: children } = await supabase
      .from("modules")
      .select("id")
      .in("parent_id", moduleIds);
    const childIds = (children ?? []).map((row) => row.id);
    if (childIds.length > 0) {
      await supabase.from("videos").delete().in("module_id", childIds);
      await supabase.from("modules").delete().in("id", childIds);
    }
    await supabase.from("modules").delete().in("id", moduleIds);
  }
  const emails = Object.values(E2E_USERS).map((user) => user.email);
  const { data: fixed } = await supabase.from("profiles").select("id").in("email", emails);
  const { data: invited } = await supabase
    .from("profiles")
    .select("id")
    .like("email", `%@${E2E_INVITE_EMAIL_DOMAIN}`);
  const testUserIds = [...(fixed ?? []), ...(invited ?? [])].map(({ id }) => id);
  // Segnalazioni delle chat fatte dai test: restano anche senza autore e falserebbero i conteggi.
  if (testUserIds.length > 0) {
    await supabase.from("chat_reports").delete().in("reporter_id", testUserIds);
  }
  for (const id of testUserIds) {
    await supabase.auth.admin.deleteUser(id);
  }
  // Temi dei test: i loro post sono già spariti con gli autori.
  await supabase.from("topics").delete().like("name", `${E2E_MODULE_PREFIX}%`);

  execFileSync(
    process.execPath,
    [
      "scripts/create-admin.mjs",
      "--email",
      E2E_USERS.admin.email,
      "--nome",
      E2E_USERS.admin.firstName,
      "--cognome",
      "Test",
    ],
    { env: { ...process.env, ADMIN_PASSWORD: E2E_PASSWORD }, stdio: "inherit" },
  );

  const keys = [
    "client",
    "disabled",
    "recovery",
    "profile",
    "coach",
    "detail",
    "toggle",
    "newPassword",
    "emailChange",
    "viewer",
    "watcher",
    "poster",
    "pausedReader",
    "pusher",
    "learner",
    ...E2E_TEAM_COACHES,
  ] as const;
  const ids: Partial<Record<(typeof keys)[number], string>> = {};
  for (const key of keys) {
    const user = E2E_USERS[key];
    const { data, error } = await supabase.auth.admin.createUser({
      email: user.email,
      password: E2E_PASSWORD,
      email_confirm: true,
      user_metadata: { first_name: user.firstName, last_name: "Test" },
    });
    if (error || !data.user) throw new Error(`Creazione di ${user.email}: ${error?.message}`);
    ids[key] = data.user.id;
    if (key === "disabled") {
      await supabase.from("profiles").update({ status: "disabled" }).eq("id", data.user.id);
    }
    if (key === "coach" || (E2E_TEAM_COACHES as readonly string[]).includes(key)) {
      await supabase.from("profiles").update({ role: "coach" }).eq("id", data.user.id);
    }
  }

  // Clienti attivi con la scheda, seguiti dall'admin dei test.
  const { data: admin } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", E2E_USERS.admin.email)
    .single();
  if (!admin) throw new Error("Admin dei test non trovato.");

  // Coach di riferimento per ogni tema attivo, come dopo la migrazione dei dati.
  const { data: topics } = await supabase.from("topics").select("id").eq("archived", false);
  const assignCoach = async (clientId: string, coachId: string) => {
    const { error } = await supabase.from("client_coaches").insert(
      (topics ?? []).map((topic) => ({
        client_id: clientId,
        topic_id: topic.id,
        coach_id: coachId,
      })),
    );
    if (error) throw new Error(`Coach di riferimento: ${error.message}`);
  };

  for (const key of Object.keys(E2E_ACTIVE_CLIENTS) as (keyof typeof E2E_ACTIVE_CLIENTS)[]) {
    const { data: created, error } = await supabase
      .from("clients")
      .insert({
        user_id: ids[key],
        first_name: E2E_USERS[key].firstName,
        last_name: "Test",
        phone: E2E_ACTIVE_CLIENTS[key],
        email: E2E_USERS[key].email,
        account_status: "active",
        phase: "in_progress",
        activated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(`Cliente ${E2E_USERS[key].email}: ${error.message}`);
    await assignCoach(created.id, admin.id);
  }

  // Una cliente In pausa da ieri: legge la bacheca solo fino a quella data (S-04).
  await supabase
    .from("clients")
    .update({ phase: "paused", phase_stopped_at: new Date(Date.now() - 86_400_000).toISOString() })
    .eq("phone", E2E_ACTIVE_CLIENTS.pausedReader);

  // Un cliente senza account seguito da busyCoach: non si può disattivare (ST-06).
  const { data: busy, error: busyError } = await supabase
    .from("clients")
    .insert({ first_name: "Bruno", last_name: "Test", phone: E2E_BUSY_COACH_CLIENT_PHONE })
    .select("id")
    .single();
  if (busyError) throw new Error(`Cliente di busyCoach: ${busyError.message}`);
  await assignCoach(busy.id, ids.busyCoach!);

  const stopOEmbed = await startFakeOEmbed();
  const stopPush = await startFakePushService();
  return async () => {
    await Promise.all([stopOEmbed(), stopPush()]);
  };
}

/**
 * oEmbed finto di YouTube: titolo "Video di prova <id>" e canale per ogni video, 401 per il
 * video privato, 404 per quello rimosso. Il server dei test lo usa tramite YOUTUBE_OEMBED_URL (playwright.config.ts).
 */
async function startFakeOEmbed(): Promise<() => Promise<void>> {
  const server = createServer((request, response) => {
    const requested = new URL(request.url ?? "/", "http://localhost").searchParams.get("url") ?? "";
    const id = new URL(requested, "https://www.youtube.com").searchParams.get("v") ?? "";
    if (!id || id === E2E_PRIVATE_VIDEO_ID) {
      response.writeHead(401).end("Unauthorized");
      return;
    }
    if (id === E2E_REMOVED_VIDEO_ID) {
      response.writeHead(404).end("Not Found");
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        title: `Video di prova ${id}`,
        author_name: "Canale di prova",
        thumbnail_url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      }),
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(E2E_OEMBED_PORT, "127.0.0.1", () => resolve());
  });
  return () => new Promise<void>((resolve) => server.close(() => resolve()));
}
