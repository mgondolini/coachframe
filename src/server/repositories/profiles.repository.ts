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
