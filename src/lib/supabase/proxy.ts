import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { decideRoute, type Visitor } from "@/lib/auth/route-access";
import type { Database } from "@/types/database";

import { AUTH_COOKIE_NAME, getPublicSupabaseEnv, getServerSupabaseUrl } from "./env";

/**
 * Rinnova la sessione Supabase, scrive i cookie aggiornati sulla risposta e manda ogni utente
 * all'area del suo ruolo (regole in src/lib/auth/route-access.ts).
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
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;

  let visitor: Visitor = { kind: "anonymous" };
  if (userId) {
    // Il proprio profilo si legge sempre (anche da disattivati): vedi la policy su profiles.
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", userId)
      .maybeSingle();
    visitor = profile
      ? { kind: "user", role: profile.role, status: profile.status }
      : { kind: "no-profile" };
  }

  const { pathname, search } = request.nextUrl;
  const decision = decideRoute(pathname, search, visitor);

  if (decision.signOut) {
    // Cancella i cookie di sessione tramite setAll, che aggiorna `response`.
    await supabase.auth.signOut({ scope: "local" });
  }

  if (decision.type === "redirect") {
    const redirect = NextResponse.redirect(new URL(decision.to, request.url));
    // I cookie appena rinnovati o cancellati devono arrivare anche con il redirect.
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  return response;
}
