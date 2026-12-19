import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { DISABLED_ERROR, LOGIN_PATH } from "@/lib/auth/route-access";
import { ROLE_HOME, type AccountStatus, type Role } from "@/lib/constants";
import * as authRepository from "@/server/repositories/auth.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";

export type CurrentUser = {
  id: string;
  role: Role;
  status: AccountStatus;
  firstName: string;
  lastName: string;
  email: string;
  avatarPath: string | null;
};

/** Utente della richiesta corrente, o null. Una sola lettura per richiesta. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const userId = await authRepository.getSessionUserId();
  if (!userId) return null;
  const profile = await profilesRepository.getProfileById(userId);
  if (!profile) return null;
  return {
    id: profile.id,
    role: profile.role,
    status: profile.status,
    firstName: profile.first_name,
    lastName: profile.last_name,
    email: profile.email,
    avatarPath: profile.avatar_path,
  };
});

/**
 * Utente attivo con uno dei ruoli indicati, altrimenti reindirizza. Il proxy fa già lo stesso
 * controllo: questo è il secondo livello, nel caso una richiesta arrivi senza passare dal proxy.
 */
export async function requireUser(roles: readonly Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN_PATH);
  if (user.status !== "active") redirect(`${LOGIN_PATH}?errore=${DISABLED_ERROR}`);
  if (!roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}

export type LoginResult =
  { ok: true; role: Role } | { ok: false; reason: "invalid_credentials" | "disabled" };

/** Login con email e password. Un account disattivato non ottiene la sessione (S-07). */
export async function login(email: string, password: string): Promise<LoginResult> {
  const result = await authRepository.signInWithPassword(email, password);
  // Account disattivato dallo staff: bloccato anche in Supabase Auth (S-07).
  if (!result.ok) {
    return { ok: false, reason: result.reason === "banned" ? "disabled" : "invalid_credentials" };
  }

  const profile = await profilesRepository.getProfileById(result.userId);
  if (!profile || profile.status !== "active") {
    await authRepository.signOut();
    return { ok: false, reason: "disabled" };
  }

  await profilesRepository.touchLastSeen(profile.id);
  return { ok: true, role: profile.role };
}

export async function logout(): Promise<void> {
  await authRepository.signOut();
}

export async function requestPasswordReset(email: string, siteUrl: string): Promise<void> {
  await authRepository.sendPasswordResetEmail(email, `${siteUrl}/auth/confirm`);
}

export const updatePassword = authRepository.updatePassword;

/** Link email gestiti da /auth/confirm: recupero password e conferma della nuova email. */
export const EMAIL_LINK_TYPES = ["recovery", "email_change"] as const;
export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

export function isEmailLinkType(value: string | null): value is EmailLinkType {
  return EMAIL_LINK_TYPES.some((type) => type === value);
}

export async function verifyEmailLink(tokenHash: string, type: EmailLinkType): Promise<boolean> {
  return authRepository.verifyEmailToken(tokenHash, type);
}

/** Link con il modello email predefinito di Supabase: funziona solo nello stesso browser. */
export async function exchangeEmailCode(code: string): Promise<boolean> {
  return authRepository.exchangeCodeForSession(code);
}
