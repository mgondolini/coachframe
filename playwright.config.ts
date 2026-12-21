import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";
import { generateVAPIDKeys } from "web-push";

import { ensurePushCertificate } from "./e2e/push-service";

const PORT = 3000;

// In locale URL e chiavi di Supabase arrivano da .env.local; in CI dall'ambiente del workflow.
// loadEnvFile non sovrascrive le variabili già impostate.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/** Chiavi VAPID dei test: quelle dell'ambiente o, se mancano, una coppia nuova a ogni giro. */
const vapid =
  process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ? {
        publicKey: process.env.VAPID_PUBLIC_KEY,
        privateKey: process.env.VAPID_PRIVATE_KEY,
      }
    : generateVAPIDKeys();

/** Variabili per il server dei test. I test di login usano Supabase locale (vedi global-setup). */
const TEST_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "e2e-publishable-key",
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? `http://localhost:${PORT}`,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? "",
  // oEmbed finto di YouTube, avviato da global-setup (porta E2E_OEMBED_PORT).
  YOUTUBE_OEMBED_URL: process.env.YOUTUBE_OEMBED_URL ?? "http://127.0.0.1:55398/oembed",
  // Notifiche push verso il servizio finto di global-setup, con il suo certificato di prova.
  VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT || "mailto:e2e@coachframe.test",
  NODE_EXTRA_CA_CERTS: ensurePushCertificate(),
};

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "it-IT",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /branding\.spec\.ts/ },
    // Nome e logo valgono per tutta l'app: questo test gira da solo, dopo gli altri.
    {
      name: "branding",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /branding\.spec\.ts/,
      dependencies: ["chromium"],
    },
  ],
  webServer: {
    command: process.env.CI ? `npm run start -- -p ${PORT}` : `npm run dev -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: TEST_ENV,
    timeout: 120_000,
  },
});
