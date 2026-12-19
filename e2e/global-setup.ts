import { execFileSync } from "node:child_process";

import { createClient } from "@supabase/supabase-js";

import {
  E2E_ACTIVE_CLIENTS,
  E2E_BUSY_COACH_CLIENT_PHONE,
  E2E_INVITE_EMAIL_DOMAIN,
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
  const emails = Object.values(E2E_USERS).map((user) => user.email);
  const { data: fixed } = await supabase.from("profiles").select("id").in("email", emails);
  const { data: invited } = await supabase
    .from("profiles")
    .select("id")
    .like("email", `%@${E2E_INVITE_EMAIL_DOMAIN}`);
  for (const { id } of [...(fixed ?? []), ...(invited ?? [])]) {
    await supabase.auth.admin.deleteUser(id);
  }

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
  for (const key of Object.keys(E2E_ACTIVE_CLIENTS) as (keyof typeof E2E_ACTIVE_CLIENTS)[]) {
    const { error } = await supabase.from("clients").insert({
      user_id: ids[key],
      first_name: E2E_USERS[key].firstName,
      last_name: "Test",
      phone: E2E_ACTIVE_CLIENTS[key],
      email: E2E_USERS[key].email,
      account_status: "active",
      phase: "in_progress",
      activated_at: new Date().toISOString(),
      coach_id: admin.id,
    });
    if (error) throw new Error(`Cliente ${E2E_USERS[key].email}: ${error.message}`);
  }

  // Un cliente senza account seguito da busyCoach: non si può disattivare (ST-06).
  const { error: busyError } = await supabase.from("clients").insert({
    first_name: "Bruno",
    last_name: "Test",
    phone: E2E_BUSY_COACH_CLIENT_PHONE,
    coach_id: ids.busyCoach,
  });
  if (busyError) throw new Error(`Cliente di busyCoach: ${busyError.message}`);
}
