import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/types/database";

import { AUTH_COOKIE_NAME, getPublicSupabaseEnv, getServerSupabaseUrl } from "./env";

/**
 * Rinnova la sessione Supabase e scrive i cookie aggiornati sulla risposta.
 * Per ora non reindirizza: lo smistamento per ruolo arriverà con il login.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { publishableKey } = getPublicSupabaseEnv();

  const supabase = createServerClient<Database>(getServerSupabaseUrl(), publishableKey, {
    cookieOptions: { name: AUTH_COOKIE_NAME },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Non mettere codice tra la creazione del client e getClaims(): è qui che il token si rinnova.
  await supabase.auth.getClaims();

  return response;
}
