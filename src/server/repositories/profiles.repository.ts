import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type ProfileRow = Tables<"profiles">;

/** Profilo letto con la sessione dell'utente: la RLS mostra il proprio, o tutti allo staff. */
export async function getProfileById(id: string): Promise<ProfileRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Lettura del profilo non riuscita: ${error.message}`);
  return data;
}

/** Ultimo accesso: colonna che l'utente non può scrivere, quindi passa dalla secret key. */
export async function touchLastSeen(id: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("profiles")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Aggiornamento dell'ultimo accesso non riuscito: ${error.message}`);
}

/**
 * Modifica dei propri dati: la RLS e i permessi per colonna limitano a nome, cognome, avatar
 * e cellulare (quest'ultimo lo usa solo lo staff).
 */
export async function updateOwnProfile(
  id: string,
  changes: {
    first_name?: string;
    last_name?: string;
    avatar_path?: string | null;
    phone?: string | null;
  },
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("profiles").update(changes).eq("id", id);
  if (error) throw new Error(`Salvataggio del profilo non riuscito: ${error.message}`);
}

/** Staff attivo, per scegliere la coach di riferimento. */
export async function listActiveStaff(): Promise<
  Pick<ProfileRow, "id" | "first_name" | "last_name" | "role" | "created_at">[]
> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, role, created_at")
    .in("role", ["admin", "coach"])
    .eq("status", "active")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Lettura del team non riuscita: ${error.message}`);
  return data;
}

/** Nomi di più persone (es. coach citate nello storico), anche se non più attive. */
export async function getProfileNames(
  ids: string[],
): Promise<Pick<ProfileRow, "id" | "first_name" | "last_name">[]> {
  if (ids.length === 0) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, first_name, last_name")
    .in("id", ids);
  if (error) throw new Error(`Lettura dei profili non riuscita: ${error.message}`);
  return data;
}
