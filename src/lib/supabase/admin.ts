import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { getServerSupabaseUrl } from "./env";

/**
 * Client con la service role key: ignora la RLS. Solo lato server, solo nei repository,
 * solo dopo aver controllato il ruolo nella Server Action.
 */
export function createSupabaseAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error(
      "Variabile d'ambiente mancante: SUPABASE_SERVICE_ROLE_KEY. Controlla .env.local (vedi .env.example).",
    );
  }

  return createClient<Database>(getServerSupabaseUrl(), serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
