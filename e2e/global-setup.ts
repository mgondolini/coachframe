import { execFileSync } from "node:child_process";

import { createClient } from "@supabase/supabase-js";

import { E2E_INVITE_EMAIL_DOMAIN, E2E_PASSWORD, E2E_PHONE_PREFIX, E2E_USERS } from "./users";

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

  for (const key of ["client", "disabled", "recovery", "profile"] as const) {
    const user = E2E_USERS[key];
    const { data, error } = await supabase.auth.admin.createUser({
      email: user.email,
      password: E2E_PASSWORD,
      email_confirm: true,
      user_metadata: { first_name: user.firstName, last_name: "Test" },
    });
    if (error || !data.user) throw new Error(`Creazione di ${user.email}: ${error?.message}`);
    if (key === "disabled") {
      await supabase.from("profiles").update({ status: "disabled" }).eq("id", data.user.id);
    }
  }
}
