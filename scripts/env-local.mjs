#!/usr/bin/env node
/**
 * Crea .env.local partendo da .env.example e dai valori di Supabase locale
 * (`supabase status -o env`). Va lanciato dopo `npm run db:start`.
 * Non sovrascrive un .env.local esistente, a meno di passare --force.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const TARGET = ".env.local";
const force = process.argv.includes("--force");

if (existsSync(TARGET) && !force) {
  console.error(`${TARGET} esiste già. Per rigenerarlo: npm run env:local -- --force`);
  process.exit(1);
}

let status;
try {
  status = execFileSync("npx", ["--no", "supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
} catch {
  console.error("Supabase locale non risponde. Avvialo prima con: npm run db:start");
  process.exit(1);
}

/** Righe KEY="valore" di `supabase status -o env`. */
const local = Object.fromEntries(
  status
    .split("\n")
    .map((line) => line.match(/^([A-Z0-9_]+)="?(.*?)"?$/))
    .filter((match) => match !== null)
    .map((match) => [match[1], match[2]]),
);

const values = {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: local.SECRET_KEY,
};

const missing = Object.entries(values).filter(([, value]) => !value);
if (missing.length > 0) {
  console.error(
    `Non trovo in "supabase status" i valori per: ${missing.map(([key]) => key).join(", ")}.\n` +
      `Copia .env.example in ${TARGET} e compilali a mano guardando "npx supabase status".`,
  );
  process.exit(1);
}

const content = readFileSync(".env.example", "utf8")
  .split("\n")
  .map((line) => {
    const key = line.match(/^([A-Z0-9_]+)=/)?.[1];
    return key && key in values ? `${key}=${values[key]}` : line;
  })
  .join("\n");

writeFileSync(TARGET, content);
console.log(`Creato ${TARGET} con i valori di Supabase locale.`);
