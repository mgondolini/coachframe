#!/usr/bin/env node
/**
 * Crea il primo admin (ST-04: il ruolo si imposta solo lato server).
 *
 *   npm run create-admin -- --email titolare@esempio.it --nome Monica --cognome Rossi
 *
 * La password si scrive nel terminale (non si vede) oppure arriva da ADMIN_PASSWORD.
 * Legge URL e secret key da .env.local; per un altro progetto: --env .env.netlify.local
 * Se l'email esiste già, l'utente diventa admin attivo e riceve la nuova password.
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline";

import { createClient } from "@supabase/supabase-js";

const MIN_PASSWORD = 8;

function exit(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    nome: { type: "string", default: "" },
    cognome: { type: "string", default: "" },
    env: { type: "string", default: ".env.local" },
  },
});

if (existsSync(values.env)) process.loadEnvFile(values.env);
else if (values.env !== ".env.local") exit(`File ${values.env} non trovato.`);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  exit(
    `Mancano NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY (in ${values.env} o nell'ambiente).`,
  );
}

const email = values.email?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  exit("Indica un'email valida con --email.");
}
if (values.nome.length > 50 || values.cognome.length > 50) {
  exit("Nome e cognome: massimo 50 caratteri ciascuno.");
}

/** Domanda con risposta nascosta (per la password). */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.startsWith(question)) process.stdout.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function readPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (!process.stdin.isTTY) exit("Nessun terminale: passa la password in ADMIN_PASSWORD.");
  const first = await askHidden(`Password (almeno ${MIN_PASSWORD} caratteri): `);
  const second = await askHidden("Ripeti la password: ");
  if (first !== second) exit("Le due password non coincidono.");
  return first;
}

console.log(`\nProgetto Supabase: ${url}`);
const password = await readPassword();
if (password.length < MIN_PASSWORD || password.length > 72) {
  exit(`La password deve avere da ${MIN_PASSWORD} a 72 caratteri.`);
}

const supabase = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const created = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { first_name: values.nome, last_name: values.cognome },
});

let userId = created.data.user?.id;

if (created.error) {
  if (created.error.code !== "email_exists")
    exit(`Creazione non riuscita: ${created.error.message}`);
  const { data: existing, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (error || !existing) exit("L'utente esiste ma il suo profilo non si trova.");
  userId = existing.id;
  const updated = await supabase.auth.admin.updateUserById(userId, { password });
  if (updated.error) exit(`Aggiornamento della password non riuscito: ${updated.error.message}`);
  console.log("L'utente esisteva già: password aggiornata.");
}

const profileUpdate = { role: "admin", status: "active" };
if (values.nome) profileUpdate.first_name = values.nome;
if (values.cognome) profileUpdate.last_name = values.cognome;

const { error: roleError } = await supabase.from("profiles").update(profileUpdate).eq("id", userId);
if (roleError) exit(`Impostazione del ruolo admin non riuscita: ${roleError.message}`);

// L'admin segue tutti i temi attivi: chi crea un cliente ne diventa coach di riferimento
// per i temi che segue. Si cambiano dal Team.
const { data: topics, error: topicsError } = await supabase
  .from("topics")
  .select("id")
  .eq("archived", false);
if (topicsError) exit(`Lettura dei temi non riuscita: ${topicsError.message}`);
if (topics.length > 0) {
  const { error: followError } = await supabase.from("coach_topics").upsert(
    topics.map((topic) => ({ coach_id: userId, topic_id: topic.id })),
    { onConflict: "coach_id,topic_id", ignoreDuplicates: true },
  );
  if (followError) exit(`Impostazione dei temi seguiti non riuscita: ${followError.message}`);
}

console.log(`\n✔ Admin pronto: ${email}. Accedi dalla pagina /login.\n`);
