/**
 * Variabili d'ambiente di Supabase. Le NEXT_PUBLIC_ vanno lette per nome esteso
 * (process.env.NEXT_PUBLIC_...), altrimenti Next non le inserisce nel bundle del browser.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Variabile d'ambiente mancante: ${name}. Controlla .env.local (vedi .env.example).`,
    );
  }
  return value;
}

/** URL e chiave pubblica: usabili sia nel browser sia sul server. */
export function getPublicSupabaseEnv() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: required(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

/**
 * URL usato dal codice server. In Docker il server non raggiunge 127.0.0.1 dell'host,
 * quindi SUPABASE_INTERNAL_URL può puntare altrove; di norma coincide con l'URL pubblico.
 */
export function getServerSupabaseUrl(): string {
  return process.env.SUPABASE_INTERNAL_URL || getPublicSupabaseEnv().url;
}

/**
 * Nome fisso del cookie di sessione: senza, @supabase/ssr lo ricava dall'URL e browser
 * e server (che possono usare URL diversi) leggerebbero cookie diversi.
 */
export const AUTH_COOKIE_NAME = "sb-coachframe-auth-token";
