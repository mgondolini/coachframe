import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "../src/types/database";
import { E2E_PASSWORD } from "./users";

/** Accesso dalla pagina di login. */
export async function login(page: Page, email: string, password = E2E_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Accedi", exact: true }).click();
}

/** Database dei test con la chiave segreta: solo per preparare o controllare lo stato. */
export function secretDb() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321",
    process.env.SUPABASE_SECRET_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
