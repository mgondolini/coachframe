import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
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
  coach_id: string;
  coach: { id: string; first_name: string; last_name: string; avatar_path: string | null } | null;
  profile: { email: string; avatar_path: string | null } | null;
  invites: { sent_at: string; expires_at: string; used_at: string | null }[];
};

// Colonne esplicite: internal_note non è leggibile dalla tabella (si legge da clients_staff).
const LIST_COLUMNS = `
  id, first_name, last_name, phone, email, account_status, phase, activated_at, created_at,
  coach_id,
  coach:profiles!clients_coach_id_fkey (id, first_name, last_name, avatar_path),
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
  { ok: true; id: string } | { ok: false; reason: "phone_taken" | "email_taken" | "not_allowed" };

/**
 * Crea il cliente con chi lo crea come coach di riferimento, l'evento "created" e, se c'è il
 * token, l'invito con l'evento "invite_sent": tutto nella stessa transazione (create_client).
 */
export async function createClient(input: {
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  invite: { tokenHash: string; expiresAt: Date } | null;
}): Promise<CreateClientResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_client", {
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_phone: input.phone,
    p_email: input.email ?? undefined,
    p_token_hash: input.invite?.tokenHash,
    p_expires_at: input.invite?.expiresAt.toISOString(),
  });
  if (error) {
    if (error.code === "23505") {
      return { ok: false, reason: isEmailConflict(error) ? "email_taken" : "phone_taken" };
    }
    if (error.code === "42501" || error.code === "23514")
      return { ok: false, reason: "not_allowed" };
    throw new Error(`Creazione del cliente non riuscita: ${error.message}`);
  }
  return { ok: true, id: data };
}

/** Email già usata: da un account (hint) o da un altro cliente (indice unico sull'email). */
function isEmailConflict(error: { message: string; hint?: string | null }): boolean {
  return error.hint === "email_taken" || error.message.includes("clients_email_unique_idx");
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

// ---------------------------------------------------------------------------
// Scheda cliente (A-03…A-05)
// ---------------------------------------------------------------------------

export type ClientDetailRow = {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  birth_date: string | null;
  account_status: StoredStatus;
  phase: Database["public"]["Enums"]["client_phase"] | null;
  phase_stopped_at: string | null;
  activated_at: string | null;
  created_at: string;
  coach_id: string;
  coach: {
    id: string;
    first_name: string;
    last_name: string;
    role: Database["public"]["Enums"]["user_role"];
    avatar_path: string | null;
  } | null;
  profile: { email: string; avatar_path: string | null; last_seen_at: string | null } | null;
  invites: {
    sent_at: string;
    expires_at: string;
    used_at: string | null;
    revoked_at: string | null;
  }[];
};

const DETAIL_COLUMNS = `
  id, user_id, first_name, last_name, phone, email, birth_date, account_status, phase,
  phase_stopped_at, activated_at, created_at, coach_id,
  coach:profiles!clients_coach_id_fkey (id, first_name, last_name, role, avatar_path),
  profile:profiles!clients_user_id_fkey (email, avatar_path, last_seen_at),
  invites:client_invites (sent_at, expires_at, used_at, revoked_at)
`;

export async function getClientDetail(id: string): Promise<ClientDetailRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .order("sent_at", { referencedTable: "client_invites", ascending: false })
    .limit(1, { referencedTable: "client_invites" })
    .maybeSingle();
  if (error) throw new Error(`Lettura del cliente non riuscita: ${error.message}`);
  return data as unknown as ClientDetailRow | null;
}

/** Nota interna: solo dalla vista per lo staff (S-03). */
export async function getClientNote(id: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients_staff")
    .select("internal_note")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Lettura della nota non riuscita: ${error.message}`);
  return data?.internal_note ?? "";
}

export type ClientEventRow = {
  id: string;
  type: Database["public"]["Enums"]["client_event_type"];
  details: Record<string, unknown>;
  created_at: string;
  actor: { first_name: string; last_name: string } | null;
};

export async function listClientEvents(clientId: string): Promise<ClientEventRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_events")
    .select(
      "id, type, details, created_at, actor:profiles!client_events_actor_id_fkey (first_name, last_name)",
    )
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Lettura dello storico non riuscita: ${error.message}`);
  return data as unknown as ClientEventRow[];
}

/** Ultimo cambio di coach: da quando la coach attuale è quella di riferimento. */
export async function getLastCoachChange(clientId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_events")
    .select("created_at")
    .eq("client_id", clientId)
    .eq("type", "coach_changed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Lettura dello storico non riuscita: ${error.message}`);
  return data?.created_at ?? null;
}

export type ClientUpdateFailure = {
  ok: false;
  reason: "not_found" | "phone_taken" | "email_taken" | "not_allowed" | "invalid";
};
export type ClientUpdateResult = { ok: true } | ClientUpdateFailure;

function updateError(
  error: { code: string; message: string; hint?: string | null },
  what: string,
): ClientUpdateFailure {
  switch (error.code) {
    case "P0002":
      return { ok: false, reason: "not_found" };
    case "23505":
      return { ok: false, reason: isEmailConflict(error) ? "email_taken" : "phone_taken" };
    case "42501":
    case "P0001":
      return { ok: false, reason: "not_allowed" };
    case "23514":
      return { ok: false, reason: "invalid" };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

export async function updateClientDetails(input: {
  clientId: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  birthDate: string | null;
}): Promise<{ ok: true; emailChangedFor: string | null } | ClientUpdateFailure> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("update_client_details", {
    p_client_id: input.clientId,
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_phone: input.phone,
    p_email: input.email,
    // La funzione accetta una data vuota: il tipo generato non lo sa.
    p_birth_date: input.birthDate as string,
  });
  if (error) return updateError(error, "Salvataggio dei dati");
  // L'utente del cliente se la sua email di accesso è cambiata.
  return { ok: true, emailChangedFor: data ?? null };
}

export async function updateClientNote(
  clientId: string,
  note: string,
): Promise<ClientUpdateResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_client_note", {
    p_client_id: clientId,
    p_note: note,
  });
  return error ? updateError(error, "Salvataggio della nota") : { ok: true };
}

export async function changeClientCoach(
  clientId: string,
  coachId: string,
): Promise<ClientUpdateResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("change_client_coach", {
    p_client_id: clientId,
    p_coach_id: coachId,
  });
  return error ? updateError(error, "Cambio della coach") : { ok: true };
}

export async function setClientPhase(
  clientId: string,
  phase: Database["public"]["Enums"]["client_phase"],
): Promise<ClientUpdateResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_client_phase", {
    p_client_id: clientId,
    p_phase: phase,
  });
  return error ? updateError(error, "Cambio di fase") : { ok: true };
}

/**
 * Account disattivato o riattivato (S-07): lo stato del profilo non lo scrive lo staff,
 * quindi passa dalla secret key. Il ruolo di chi agisce lo controlla la Server Action.
 */
export async function setClientAccountDisabled(input: {
  clientId: string;
  disabled: boolean;
  actorId: string;
}): Promise<{ ok: true; userId: string } | { ok: false; reason: "not_allowed" }> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("set_client_account_disabled", {
    p_client_id: input.clientId,
    p_disabled: input.disabled,
    p_actor_id: input.actorId,
  });
  if (error) {
    if (error.code === "P0001" || error.code === "P0002")
      return { ok: false, reason: "not_allowed" };
    throw new Error(`Cambio di stato dell'account non riuscito: ${error.message}`);
  }
  return { ok: true, userId: data };
}

/** Riporta la scheda all'email precedente se Supabase Auth rifiuta quella nuova. Secret key. */
export async function restoreClientEmail(clientId: string, email: string | null): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("clients").update({ email }).eq("id", clientId);
  if (error) throw new Error(`Ripristino dell'email non riuscito: ${error.message}`);
}

/** Coach di riferimento del cliente che chiede: nome e cellulare (V-03). */
export async function getMyCoachContact(): Promise<{
  firstName: string;
  lastName: string;
  phone: string | null;
} | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_coach_contact");
  if (error) throw new Error(`Lettura della coach non riuscita: ${error.message}`);
  const row = data?.[0];
  return row ? { firstName: row.first_name, lastName: row.last_name, phone: row.phone } : null;
}
