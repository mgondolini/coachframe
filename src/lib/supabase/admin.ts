import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { getServerSupabaseUrl } from "./env";

/**
 * Client con la secret key: ignora la RLS. Solo lato server, solo nei repository,
 * solo dopo aver controllato il ruolo nella Server Action.
 */
export function createSupabaseAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "Variabile d'ambiente mancante: SUPABASE_SECRET_KEY. Controlla .env.local (vedi .env.example).",
    );
  }

  return createClient<Database>(getServerSupabaseUrl(), secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
