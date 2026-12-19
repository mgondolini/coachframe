import "server-only";

import type { EmailOtpType } from "@supabase/supabase-js";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Accesso a Supabase Auth con la sessione dell'utente (cookie). */

export type SignInResult = { ok: true; userId: string } | { ok: false };

export async function signInWithPassword(email: string, password: string): Promise<SignInResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { ok: false };
  return { ok: true, userId: data.user.id };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
}

/** Id dell'utente della sessione, verificato sulla firma del token. */
export async function getSessionUserId(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

export async function sendPasswordResetEmail(email: string, redirectTo: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // L'esito non si comunica all'utente: non deve capire se l'email esiste.
  await supabase.auth.resetPasswordForEmail(email, { redirectTo });
}

export type UpdatePasswordResult =
  | { ok: true }
  | { ok: false; reason: "same_password" | "weak_password" | "no_session" | "unknown" };

export async function updatePassword(password: string): Promise<UpdatePasswordResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return { ok: true };
  switch (error.code) {
    case "same_password":
      return { ok: false, reason: "same_password" };
    case "weak_password":
      return { ok: false, reason: "weak_password" };
    case "session_not_found":
    case "session_expired":
      return { ok: false, reason: "no_session" };
    default:
      return { ok: false, reason: "unknown" };
  }
}

/** Verifica il link arrivato per email e apre la sessione. */
export async function verifyEmailToken(tokenHash: string, type: EmailOtpType): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  return !error;
}

/** Link nel formato predefinito di Supabase (PKCE): scambia il codice con la sessione. */
export async function exchangeCodeForSession(code: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return !error;
}
