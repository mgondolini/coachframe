import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Inviti letti e usati da chi non ha ancora un account: passano dalla secret key.
 * Si cercano solo per hash del token, mai per numero o nome.
 */

export type InviteLookup = {
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  client: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
    account_status: string;
    user_id: string | null;
  };
};

export async function findInviteByTokenHash(tokenHash: string): Promise<InviteLookup | null> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("client_invites")
    .select(
      "expires_at, used_at, revoked_at, client:clients!client_invites_client_id_fkey (first_name, last_name, phone, email, account_status, user_id)",
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) throw new Error(`Lettura dell'invito non riuscita: ${error.message}`);
  return data as unknown as InviteLookup | null;
}

/** Attivazione in un'unica transazione (funzione activate_client_invite). */
export async function activateInvite(input: {
  tokenHash: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarPath: string;
}): Promise<{ ok: true } | { ok: false; reason: "invalid_invite" }> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.rpc("activate_client_invite", {
    p_token_hash: input.tokenHash,
    p_user_id: input.userId,
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_email: input.email,
    p_avatar_path: input.avatarPath,
  });
  if (error) {
    if (error.code === "P0001") return { ok: false, reason: "invalid_invite" };
    throw new Error(`Attivazione non riuscita: ${error.message}`);
  }
  return { ok: true };
}
