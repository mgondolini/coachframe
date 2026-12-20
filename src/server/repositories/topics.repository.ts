import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Temi della bacheca (A-11, A-12): elenco completo, conteggi e scritture dello staff (RLS).
 */

export type TopicAdminRow = {
  id: string;
  name: string;
  color: string;
  position: number;
  archived: boolean;
};

/** Tutti i temi, anche archiviati, nell'ordine scelto. */
export async function listAllTopics(): Promise<TopicAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("topics")
    .select("id, name, color, position, archived")
    .order("position")
    .order("name");
  if (error) throw new Error(`Lettura dei temi non riuscita: ${error.message}`);
  return data;
}

/** Post per tema, solo quelli che chi chiede può leggere. */
export async function postCounts(): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("post_topic_counts");
  if (error) throw new Error(`Conteggio dei post non riuscito: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.topic_id, row.posts]));
}

export type TopicWriteResult =
  { ok: true } | { ok: false; reason: "not_allowed" | "not_found" | "name_taken" | "stale" };

type DbError = { code: string; message: string };

function writeError(error: DbError, what: string): Extract<TopicWriteResult, { ok: false }> {
  switch (error.code) {
    case "42501":
      return { ok: false, reason: "not_allowed" };
    case "23505":
      return { ok: false, reason: "name_taken" };
    case "P0001":
      return { ok: false, reason: "stale" };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

export async function createTopic(input: {
  name: string;
  color: string;
}): Promise<TopicWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("topics").insert({ name: input.name, color: input.color });
  return error ? writeError(error, "Creazione del tema") : { ok: true };
}

/** Modifica o archiviazione: la RLS lascia passare solo lo staff (nessuna riga = not_found). */
export async function updateTopic(
  topicId: string,
  values: { name?: string; color?: string; archived?: boolean },
): Promise<TopicWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("topics")
    .update(values)
    .eq("id", topicId)
    .select("id");
  if (error) return writeError(error, "Modifica del tema");
  return data.length ? { ok: true } : { ok: false, reason: "not_found" };
}

export async function reorderTopics(ids: string[]): Promise<TopicWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reorder_topics", { p_ids: ids });
  return error ? writeError(error, "Riordino dei temi") : { ok: true };
}
