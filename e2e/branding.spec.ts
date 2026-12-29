import path from "node:path";

import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

const LOGO = path.join(__dirname, "fixtures", "avatar.png");

/** Accesso diretto al database locale: per leggere e rimettere nome e logo di prima. */
function adminDb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// Gira da solo, dopo gli altri test (vedi playwright.config.ts): cambia nome e logo di tutta l'app.
test("nome e logo cambiati si vedono subito in menu e titolo", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.getByRole("link", { name: "Impostazioni studio" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Impostazioni studio");

  const nameField = page.getByLabel("Nome dell'app");
  const db = adminDb();
  const { data: original } = await db.from("app_settings").select("app_name, logo_path").single();
  try {
    await nameField.fill("");
    await page.getByRole("button", { name: "Salva impostazioni" }).click();
    await expect(page.getByText("Inserisci il nome dell'app.")).toBeVisible();

    await nameField.fill("Studio Prova E2E");
    await expect(page.getByText("16/30")).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(LOGO);
    await expect(page.getByAltText("Anteprima del logo")).toBeVisible();
    await page.getByRole("button", { name: "Salva impostazioni" }).click();
    await expect(page.getByText("Impostazioni salvate.")).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveTitle(/Studio Prova E2E/);
    const brand = page.getByRole("link", { name: "Studio Prova E2E" }).first();
    await expect(brand).toBeVisible();
    await expect(brand.locator("img")).toHaveAttribute(
      "src",
      /\/storage\/v1\/object\/public\/branding\/logo-/,
    );

    // L'app installabile prende nome e icone dalle impostazioni, senza deploy (A-17, NF-02).
    const manifest = await (await page.request.get("/manifest.webmanifest")).json();
    expect(manifest.name).toBe("Studio Prova E2E");
    const icon = manifest.icons.find((item: { sizes: string }) => item.sizes === "512x512");
    expect(icon.src).toMatch(/^\/icona\/512\?v=logo-/);
    const iconResponse = await page.request.get(icon.src);
    expect(iconResponse.headers()["content-type"]).toBe("image/png");
    expect((await iconResponse.body()).length).toBeGreaterThan(1000);

    // Senza logo: le foglie del marchio e il nome.
    await page.goto("/admin/impostazioni");
    await page.getByRole("button", { name: "Rimuovi logo" }).click();
    await expect(page.getByText("Nessun logo caricato.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Salva impostazioni" }).click();
    await expect(page.getByText("Impostazioni salvate.")).toBeVisible();
    await page.goto("/admin");
    await expect(
      page.getByRole("link", { name: "Studio Prova E2E" }).first().locator("img"),
    ).toHaveCount(0);
    // Senza logo l'icona usa le foglie del marchio.
    const plain = await (await page.request.get("/manifest.webmanifest")).json();
    expect(plain.icons[0].src).toMatch(/\?v=foglie$/);
    expect((await page.request.get(plain.icons[0].src)).headers()["content-type"]).toBe(
      "image/png",
    );
  } finally {
    // Anche se il test si ferma a metà: nome e logo tornano quelli di prima.
    await db
      .from("app_settings")
      .update({
        app_name: original?.app_name ?? "WellUp",
        logo_path: original?.logo_path ?? null,
      })
      .eq("singleton", true);
  }
});
