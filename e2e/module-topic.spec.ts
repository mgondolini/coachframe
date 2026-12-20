import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import type { Database } from "../src/types/database";
import { login } from "./helpers";
import { E2E_ACTIVE_CLIENTS, E2E_MODULE_PREFIX, E2E_USERS } from "./users";

// Tema dei moduli video: l'admin lo sceglie, la cliente lo vede e "Chiedi come sbloccarlo"
// scrive al coach di riferimento di quel tema.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const moduleTitle = `${E2E_MODULE_PREFIX}Tema ${run}`;
const SALES_COACH_PHONE = "+393479876543";
const ids = { client: "", sales: "", coach: "", previousCoach: "" };

function db() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

test.beforeAll(async () => {
  const supabase = db();
  ids.sales = (
    await supabase.from("topics").select("id").eq("name", "Vendite").single().throwOnError()
  ).data.id;
  ids.coach = (
    await supabase
      .from("profiles")
      .select("id")
      .eq("email", E2E_USERS.coach.email)
      .single()
      .throwOnError()
  ).data.id;
  ids.client = (
    await supabase
      .from("clients")
      .select("id")
      .eq("phone", E2E_ACTIVE_CLIENTS.viewer)
      .single()
      .throwOnError()
  ).data.id;
  // Per Vendite la cliente ha come riferimento la coach dei test, con un suo cellulare.
  const current = await supabase
    .from("client_coaches")
    .select("coach_id")
    .eq("client_id", ids.client)
    .eq("topic_id", ids.sales)
    .single()
    .throwOnError();
  ids.previousCoach = current.data.coach_id;
  await supabase
    .from("client_coaches")
    .update({ coach_id: ids.coach })
    .eq("client_id", ids.client)
    .eq("topic_id", ids.sales)
    .throwOnError();
  await supabase
    .from("profiles")
    .update({ phone: SALES_COACH_PHONE })
    .eq("id", ids.coach)
    .throwOnError();
});

test.afterAll(async () => {
  const supabase = db();
  await supabase
    .from("client_coaches")
    .update({ coach_id: ids.previousCoach })
    .eq("client_id", ids.client)
    .eq("topic_id", ids.sales);
  await supabase.from("profiles").update({ phone: null }).eq("id", ids.coach);
});

test("l'admin dà un tema al modulo: compare nell'albero e nell'intestazione", async ({ page }) => {
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  await page.goto("/admin/video");

  await page.getByRole("button", { name: "Nuovo modulo" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Nuovo modulo" });
  await dialog.getByLabel("Nome").fill(moduleTitle);
  await expect(dialog.getByLabel("Tema")).toHaveValue("");
  await dialog.getByLabel("Tema").selectOption({ label: "Vendite" });
  await dialog.getByRole("button", { name: "Salva modulo" }).click();
  await expect(page.getByText(`Modulo ${moduleTitle} creato.`)).toBeVisible();

  const treeItem = page
    .getByRole("navigation", { name: "Moduli" })
    .getByRole("link", { name: new RegExp(moduleTitle) });
  await expect(treeItem).toContainText("Vendite");
  const panel = page.getByRole("region", { name: moduleTitle });
  await expect(panel.getByText("Vendite", { exact: true })).toBeVisible();

  // Il sottomodulo non sceglie il tema: lo prende dal modulo principale.
  await panel.getByRole("button", { name: "Nuovo sottomodulo" }).click();
  const sub = page.getByRole("dialog", { name: `Nuovo sottomodulo di ${moduleTitle}` });
  await expect(sub.getByLabel("Tema")).toHaveCount(0);
  await expect(sub.getByText(/ne prende il tema/)).toBeVisible();
  await sub.getByRole("button", { name: "Annulla" }).click();

  // In modifica il tema scelto è già selezionato.
  await panel.getByRole("button", { name: "Modifica modulo", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Modifica modulo" });
  await expect(edit.getByLabel("Tema")).toHaveValue(ids.sales);
  await edit.getByRole("button", { name: "Annulla" }).click();
});

test("la cliente vede il tema e chiede di sbloccare al coach di quel tema", async ({ page }) => {
  await login(page, E2E_USERS.viewer.email);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/video");
  const card = page
    .getByRole("region", { name: "Moduli" })
    .getByRole("listitem")
    .filter({ hasText: moduleTitle });
  await expect(card.getByText("Vendite", { exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: /Chiedi come sbloccarlo/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/393479876543\?text=/,
  );
});
