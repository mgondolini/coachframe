import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

import { AUTH_COOKIE_NAME, getPublicSupabaseEnv } from "./env";

/** Client per i Client Component. Usa solo la chiave pubblica: i permessi li decide la RLS. */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey, {
    cookieOptions: { name: AUTH_COOKIE_NAME },
  });
}
