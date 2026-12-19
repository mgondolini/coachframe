import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "@/types/database";

import { AUTH_COOKIE_NAME, getPublicSupabaseEnv, getServerSupabaseUrl } from "./env";

/**
 * Client per Server Component, Server Action e Route Handler, con la sessione dell'utente.
 * Creane uno nuovo per ogni richiesta.
 */
export async function createSupabaseServerClient() {
  // Tutto ciò che segue gira solo a richiesta (mai nel prerender): il client legge l'ora
  // per controllare la scadenza del token, e i dati dipendono dall'utente.
  await io();
  const cookieStore = await cookies();
  const { publishableKey } = getPublicSupabaseEnv();

  return createServerClient<Database>(getServerSupabaseUrl(), publishableKey, {
    cookieOptions: { name: AUTH_COOKIE_NAME },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Nei Server Component i cookie sono in sola lettura: il rinnovo lo fa il proxy.
        }
      },
    },
  });
}
