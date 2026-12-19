import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type StoredStatus = Database["public"]["Enums"]["client_account_status"];

/** Riga dell'elenco clienti, letta con i permessi dello staff (RLS). */
export type ClientListRow = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  account_status: StoredStatus;
  phase: Database["public"]["Enums"]["client_phase"] | null;
  activated_at: string | null;
  created_at: string;
  coach: { id: string; first_name: string; last_name: string } | null;
  profile: { email: string; avatar_path: string | null } | null;
  invites: { sent_at: string; expires_at: string; used_at: string | null }[];
};

// Colonne esplicite: internal_note non è leggibile dalla tabella (si legge da clients_staff).
const LIST_COLUMNS = `
  id, first_name, last_name, phone, email, account_status, phase, activated_at, created_at,
  coach:profiles!clients_coach_id_fkey (id, first_name, last_name),
  profile:profiles!clients_user_id_fkey (email, avatar_path),
  invites:client_invites (sent_at, expires_at, used_at)
`;

export async function listClients(): Promise<ClientListRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .order("sent_at", { referencedTable: "client_invites", ascending: false })
    .limit(1, { referencedTable: "client_invites" });
  if (error) throw new Error(`Lettura dei clienti non riuscita: ${error.message}`);
  return data as unknown as ClientListRow[];
}

export type ClientForInvite = {
  id: string;
  first_name: string;
  phone: string;
  account_status: StoredStatus;
};

export async function getClientForInvite(id: string): Promise<ClientForInvite | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, first_name, phone, account_status")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Lettura del cliente non riuscita: ${error.message}`);
  return data;
}

export type CreateClientResult =
  { ok: true; id: string } | { ok: false; reason: "phone_taken" | "invalid_coach" };

/** Crea il cliente e l'evento "created" nella stessa transazione (funzione create_client). */
export async function createClient(input: {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  coachId: string;
}): Promise<CreateClientResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_client", {
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_phone: input.phone,
    p_email: input.email,
    p_coach_id: input.coachId,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, reason: "phone_taken" };
    if (error.code === "23514") return { ok: false, reason: "invalid_coach" };
    throw new Error(`Creazione del cliente non riuscita: ${error.message}`);
  }
  return { ok: true, id: data };
}

/** Nuovo invito: annulla quello aperto e scrive lo storico (funzione create_client_invite). */
export async function createInvite(input: {
  clientId: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<{ ok: true } | { ok: false; reason: "not_invitable" }> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_client_invite", {
    p_client_id: input.clientId,
    p_token_hash: input.tokenHash,
    p_expires_at: input.expiresAt.toISOString(),
  });
  if (error) {
    if (error.code === "P0001" || error.code === "P0002") {
      return { ok: false, reason: "not_invitable" };
    }
    throw new Error(`Creazione dell'invito non riuscita: ${error.message}`);
  }
  return { ok: true };
}

/** Il cliente collegato all'utente della sessione (la RLS mostra solo il proprio). */
export async function getOwnClient(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, phone, account_status, phase")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Lettura del cliente non riuscita: ${error.message}`);
  return data;
}
