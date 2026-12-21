import "server-only";

import type { EmailOtpType } from "@supabase/supabase-js";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Accesso a Supabase Auth con la sessione dell'utente (cookie). */

export type SignInResult =
  { ok: true; userId: string } | { ok: false; reason: "invalid_credentials" | "banned" };

export async function signInWithPassword(email: string, password: string): Promise<SignInResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  // Supabase controlla prima la password: "banned" arriva solo con le credenziali giuste.
  if (error?.code === "user_banned") return { ok: false, reason: "banned" };
  if (error || !data.user) return { ok: false, reason: "invalid_credentials" };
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

export type CreateUserResult =
  | { ok: true; userId: string }
  | { ok: false; reason: "email_exists" | "weak_password" | "unknown" };

/** Crea un utente con email già confermata (attivazione da invito, N-07). Secret key. */
export async function createConfirmedUser(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** Consenso all'informativa privacy: il database ne salva la data nel profilo (NF-05). */
  privacyAccepted?: boolean;
}): Promise<CreateUserResult> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      first_name: input.firstName,
      last_name: input.lastName,
      ...(input.privacyAccepted ? { privacy_accepted: "true" } : {}),
    },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists") return { ok: false, reason: "email_exists" };
    if (error?.code === "weak_password") return { ok: false, reason: "weak_password" };
    return { ok: false, reason: "unknown" };
  }
  return { ok: true, userId: data.user.id };
}

export async function deleteUser(userId: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  await supabase.auth.admin.deleteUser(userId);
}

/**
 * Elimina l'utente da Supabase Auth; il profilo se ne va con lui. Falso se il database lo
 * impedisce (es. è ancora coach di riferimento di un cliente).
 */
export async function deleteUserChecked(userId: string): Promise<boolean> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.auth.admin.deleteUser(userId);
  return !error;
}

export type UpdateEmailResult =
  { ok: true } | { ok: false; reason: "email_exists" | "same_email" | "unknown" };

/** Cambio email: Supabase manda il link di conferma al nuovo indirizzo. */
export async function updateEmail(email: string, redirectTo: string): Promise<UpdateEmailResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectTo });
  if (!error) return { ok: true };
  if (error.code === "email_exists") return { ok: false, reason: "email_exists" };
  if (error.code === "same_email") return { ok: false, reason: "same_email" };
  return { ok: false, reason: "unknown" };
}

/**
 * Blocca o sblocca l'utente in Supabase Auth (S-07): da bloccato non apre sessioni nuove e
 * non rinnova quelle aperte. Il blocco dura finché lo staff non riattiva l'account.
 */
export async function setUserBanned(userId: string, banned: boolean): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.auth.admin.updateUserById(userId, {
    ban_duration: banned ? "876000h" : "none",
  });
  if (error) throw new Error(`Blocco dell'utente non riuscito: ${error.message}`);
}

export type SetPasswordResult = { ok: true } | { ok: false; reason: "weak_password" | "unknown" };

/** Nuova password scelta dal link di WhatsApp (N-02). Secret key. */
export async function setUserPassword(
  userId: string,
  password: string,
): Promise<SetPasswordResult> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.auth.admin.updateUserById(userId, { password });
  if (!error) return { ok: true };
  if (error.code === "weak_password") return { ok: false, reason: "weak_password" };
  return { ok: false, reason: "unknown" };
}

export type SetEmailResult = { ok: true } | { ok: false; reason: "email_taken" | "unknown" };

/** Email di accesso cambiata dallo staff (A-04): già confermata, vale subito. Secret key. */
export async function setUserEmail(userId: string, email: string): Promise<SetEmailResult> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.auth.admin.updateUserById(userId, {
    email,
    email_confirm: true,
  });
  if (!error) return { ok: true };
  if (error.code === "email_exists") return { ok: false, reason: "email_taken" };
  return { ok: false, reason: "unknown" };
}
