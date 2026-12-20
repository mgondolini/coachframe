import "server-only";

import type { StaffRole } from "@/lib/constants";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

/** Team (A-13, A-14): persone dello staff e inviti delle coach. Le scritture solo l'admin. */

export type StaffMemberRow = Pick<
  Tables<"profiles">,
  "id" | "first_name" | "last_name" | "email" | "avatar_path" | "role" | "status" | "created_at"
>;

export async function listStaffMembers(): Promise<StaffMemberRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, email, avatar_path, role, status, created_at")
    .in("role", ["admin", "coach"])
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Lettura del team non riuscita: ${error.message}`);
  return data;
}

/** Numero di clienti per coach di riferimento. */
export async function countClientsByCoach(): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("clients").select("coach_id");
  if (error) throw new Error(`Conteggio dei clienti non riuscito: ${error.message}`);
  const counts = new Map<string, number>();
  for (const row of data) counts.set(row.coach_id, (counts.get(row.coach_id) ?? 0) + 1);
  return counts;
}

export type StaffInviteRow = Pick<
  Tables<"staff_invites">,
  "id" | "first_name" | "last_name" | "phone" | "role" | "sent_at" | "expires_at"
>;

/** Inviti aperti: non usati e non annullati (anche se scaduti). */
export async function listOpenStaffInvites(): Promise<StaffInviteRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .select("id, first_name, last_name, phone, role, sent_at, expires_at")
    .is("used_at", null)
    .is("revoked_at", null)
    .order("sent_at", { ascending: true });
  if (error) throw new Error(`Lettura degli inviti non riuscita: ${error.message}`);
  return data;
}

export async function getOpenStaffInvite(id: string): Promise<StaffInviteRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .select("id, first_name, last_name, phone, role, sent_at, expires_at")
    .eq("id", id)
    .is("used_at", null)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw new Error(`Lettura dell'invito non riuscita: ${error.message}`);
  return data;
}

export type StaffInviteWriteResult =
  { ok: true; id: string } | { ok: false; reason: "phone_taken" | "not_found" | "not_allowed" };

function inviteError(error: { code: string; message: string }): StaffInviteWriteResult {
  if (error.code === "23505") return { ok: false, reason: "phone_taken" };
  if (error.code === "P0002") return { ok: false, reason: "not_found" };
  if (error.code === "42501") return { ok: false, reason: "not_allowed" };
  throw new Error(`Invito della coach non riuscito: ${error.message}`);
}

export async function createStaffInvite(input: {
  firstName: string;
  lastName: string;
  phone: string;
  role: StaffRole;
  tokenHash: string;
  expiresAt: Date;
}): Promise<StaffInviteWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_staff_invite", {
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_phone: input.phone,
    p_role: input.role,
    p_token_hash: input.tokenHash,
    p_expires_at: input.expiresAt.toISOString(),
  });
  return error ? inviteError(error) : { ok: true, id: data };
}

export async function renewStaffInvite(input: {
  inviteId: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<StaffInviteWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("renew_staff_invite", {
    p_invite_id: input.inviteId,
    p_token_hash: input.tokenHash,
    p_expires_at: input.expiresAt.toISOString(),
  });
  return error ? inviteError(error) : { ok: true, id: data };
}

export async function revokeStaffInvite(id: string): Promise<{ ok: boolean }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("used_at", null)
    .is("revoked_at", null)
    .select("id");
  if (error) throw new Error(`Annullamento dell'invito non riuscito: ${error.message}`);
  return { ok: data.length > 0 };
}

export type SetStaffDisabledResult =
  { ok: true } | { ok: false; reason: "has_clients" | "self" | "not_found" | "not_allowed" };

/** Stato nel profilo (ST-06): la funzione controlla admin, sé stessa e clienti assegnati. */
export async function setStaffDisabled(input: {
  userId: string;
  disabled: boolean;
  actorId: string;
}): Promise<SetStaffDisabledResult> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.rpc("set_staff_disabled", {
    p_user_id: input.userId,
    p_disabled: input.disabled,
    p_actor_id: input.actorId,
  });
  if (!error) return { ok: true };
  if (error.code === "P0001" && error.hint === "has_clients")
    return { ok: false, reason: "has_clients" };
  if (error.code === "P0001" && error.hint === "self") return { ok: false, reason: "self" };
  if (error.code === "P0002") return { ok: false, reason: "not_found" };
  if (error.code === "42501") return { ok: false, reason: "not_allowed" };
  throw new Error(`Cambio di stato della coach non riuscito: ${error.message}`);
}

/** Persona del team da eliminare: ruolo, avatar e numero di clienti di riferimento. */
export async function getStaffMemberForDelete(userId: string): Promise<{
  role: Tables<"profiles">["role"];
  avatarPath: string | null;
  clientsCount: number;
} | null> {
  const supabase = createSupabaseAdminClient();
  const [{ data: profile, error }, { count, error: countError }] = await Promise.all([
    supabase.from("profiles").select("role, avatar_path").eq("id", userId).maybeSingle(),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("coach_id", userId),
  ]);
  if (error) throw new Error(`Lettura della persona del team non riuscita: ${error.message}`);
  if (countError) throw new Error(`Conteggio dei clienti non riuscito: ${countError.message}`);
  if (!profile) return null;
  return { role: profile.role, avatarPath: profile.avatar_path, clientsCount: count ?? 0 };
}

// ---------------------------------------------------------------------------
// Dal link di invito, senza account: secret key, ricerca solo per hash del token.
// ---------------------------------------------------------------------------

export type StaffInviteLookup = Pick<
  Tables<"staff_invites">,
  "first_name" | "last_name" | "phone" | "role" | "expires_at" | "used_at" | "revoked_at"
>;

export async function findStaffInviteByTokenHash(
  tokenHash: string,
): Promise<StaffInviteLookup | null> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .select("first_name, last_name, phone, role, expires_at, used_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) throw new Error(`Lettura dell'invito non riuscita: ${error.message}`);
  return data;
}

/** Registrazione della coach in un'unica transazione (funzione activate_staff_invite). */
export async function activateStaffInvite(input: {
  tokenHash: string;
  userId: string;
  firstName: string;
  lastName: string;
  avatarPath: string;
}): Promise<{ ok: true } | { ok: false }> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.rpc("activate_staff_invite", {
    p_token_hash: input.tokenHash,
    p_user_id: input.userId,
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_avatar_path: input.avatarPath,
  });
  if (error) {
    if (error.code === "P0001") return { ok: false };
    throw new Error(`Registrazione della coach non riuscita: ${error.message}`);
  }
  return { ok: true };
}
