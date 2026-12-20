import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Temi e coach di riferimento (ST-05, A-05, A-13, S-03): temi della bacheca, temi seguiti
 * da ogni coach e, per ogni cliente, un coach per tema. Le scritture le fa solo l'admin
 * (RLS e funzioni del database).
 */

export type TopicRow = { id: string; name: string; color: string; position: number };

/** Temi attivi, nell'ordine scelto (A-11). */
export async function listActiveTopics(): Promise<TopicRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("topics")
    .select("id, name, color, position")
    .eq("archived", false)
    .order("position")
    .order("name");
  if (error) throw new Error(`Lettura dei temi non riuscita: ${error.message}`);
  return data;
}

/** Temi seguiti, per coach. */
export async function listCoachTopics(): Promise<{ coach_id: string; topic_id: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("coach_topics").select("coach_id, topic_id");
  if (error) throw new Error(`Lettura dei temi seguiti non riuscita: ${error.message}`);
  return data;
}

export type ReferenceAssignmentRow = {
  coach_id: string;
  client: { id: string; first_name: string; last_name: string } | null;
  topic: { name: string; position: number } | null;
};

/** Tutte le righe "coach di riferimento", con cliente e tema: per il Team (A-13, ST-06). */
export async function listReferenceAssignments(): Promise<ReferenceAssignmentRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_coaches")
    .select(
      "coach_id, client:clients!client_coaches_client_id_fkey (id, first_name, last_name), topic:topics (name, position)",
    );
  if (error) throw new Error(`Lettura dei coach di riferimento non riuscita: ${error.message}`);
  return data as unknown as ReferenceAssignmentRow[];
}

export type CoachWriteResult =
  { ok: true } | { ok: false; reason: "not_allowed" | "not_found" | "invalid" };

function writeError(
  error: { code: string; message: string },
  what: string,
): Extract<CoachWriteResult, { ok: false }> {
  switch (error.code) {
    case "42501":
      return { ok: false, reason: "not_allowed" };
    case "P0002":
    case "23503":
      return { ok: false, reason: "not_found" };
    case "23514":
      return { ok: false, reason: "invalid" };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

/** Temi seguiti da un coach: l'elenco sostituisce quello di prima (set_coach_topics). */
export async function setCoachTopics(
  coachId: string,
  topicIds: string[],
): Promise<CoachWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_coach_topics", {
    p_coach_id: coachId,
    p_topic_ids: topicIds,
  });
  return error ? writeError(error, "Salvataggio dei temi") : { ok: true };
}

/** Assegna o cambia il coach di un tema, con lo storico (set_client_coach). */
export async function setClientCoach(input: {
  clientId: string;
  topicId: string;
  coachId: string;
}): Promise<CoachWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_client_coach", {
    p_client_id: input.clientId,
    p_topic_id: input.topicId,
    p_coach_id: input.coachId,
  });
  return error ? writeError(error, "Cambio del coach di riferimento") : { ok: true };
}

/** Toglie il coach di un tema, con lo storico (remove_client_coach). */
export async function removeClientCoach(input: {
  clientId: string;
  topicId: string;
}): Promise<CoachWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("remove_client_coach", {
    p_client_id: input.clientId,
    p_topic_id: input.topicId,
  });
  return error ? writeError(error, "Rimozione del coach di riferimento") : { ok: true };
}

export type MyCoachRow = {
  topicId: string;
  topicName: string;
  topicColor: string;
  firstName: string;
  lastName: string;
  avatarPath: string | null;
  phone: string | null;
};

/** Coach del cliente che chiede, per tema (my_coaches): il cliente non legge i profili. */
export async function listMyCoaches(): Promise<MyCoachRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_coaches");
  if (error) throw new Error(`Lettura dei coach non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    topicId: row.topic_id,
    topicName: row.topic_name,
    topicColor: row.topic_color,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarPath: row.avatar_path,
    phone: row.phone,
  }));
}
