import "server-only";

import type { ModuleRow } from "@/lib/modules";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type DbError = { code: string; message: string; hint?: string | null };

export type ModuleWriteFailure = {
  ok: false;
  reason: "not_found" | "not_empty" | "too_deep" | "stale" | "not_allowed" | "topic_unavailable";
};
export type ModuleWriteResult<T extends object = object> = ({ ok: true } & T) | ModuleWriteFailure;

function writeError(error: DbError, what: string): ModuleWriteFailure {
  switch (error.code) {
    case "23503":
      return { ok: false, reason: "not_empty" };
    case "23514":
      return { ok: false, reason: "too_deep" };
    case "P0001":
      return { ok: false, reason: "stale" };
    case "42501":
      return { ok: false, reason: "not_allowed" };
    case "P0002":
      if (error.hint === "topic") return { ok: false, reason: "topic_unavailable" };
      throw new Error(`${what} non riuscito: ${error.message}`);
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

/** Tutti i moduli e sottomoduli (la RLS li mostra agli utenti attivi). */
export async function listModules(): Promise<ModuleRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("modules")
    .select(
      "id, parent_id, title, description, always_included, position, topic:topics(id, name, color, archived)",
    )
    .order("position");
  if (error) throw new Error(`Lettura dei moduli non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    title: row.title,
    description: row.description,
    alwaysIncluded: row.always_included,
    position: row.position,
    topic: row.topic ?? null,
  }));
}

/** Numero di video per modulo (bozze comprese: le legge solo lo staff). */
export async function countVideosByModule(): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("videos").select("module_id");
  if (error) throw new Error(`Conteggio dei video non riuscito: ${error.message}`);
  const counts = new Map<string, number>();
  for (const { module_id } of data ?? []) counts.set(module_id, (counts.get(module_id) ?? 0) + 1);
  return counts;
}

export async function createModule(input: {
  parentId: string | null;
  title: string;
  description: string;
  alwaysIncluded: boolean;
  topicId: string | null;
}): Promise<ModuleWriteResult<{ id: string }>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("modules")
    .insert({
      parent_id: input.parentId,
      title: input.title,
      description: input.description,
      // Solo i moduli principali: un sottomodulo segue il genitore.
      always_included: input.parentId ? false : input.alwaysIncluded,
      topic_id: input.parentId ? null : input.topicId,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23503") return { ok: false, reason: "not_found" };
    return writeError(error, "Creazione del modulo");
  }
  return { ok: true, id: data.id };
}

export async function updateModule(input: {
  moduleId: string;
  title: string;
  description: string;
  alwaysIncluded: boolean;
  topicId: string | null;
}): Promise<ModuleWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data: current } = await supabase
    .from("modules")
    .select("parent_id")
    .eq("id", input.moduleId)
    .maybeSingle();
  if (!current) return { ok: false, reason: "not_found" };

  const { data, error } = await supabase
    .from("modules")
    .update({
      title: input.title,
      description: input.description,
      // Un sottomodulo non ha "Sempre incluso": segue il genitore.
      always_included: current.parent_id ? false : input.alwaysIncluded,
      // Il tema solo sui moduli principali: un sottomodulo prende quello del genitore.
      topic_id: current.parent_id ? null : input.topicId,
    })
    .eq("id", input.moduleId)
    .select("id");
  if (error) return writeError(error, "Modifica del modulo");
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}

/** Elimina un modulo vuoto: con video o sottomoduli il database lo rifiuta (A-09). */
export async function deleteModule(moduleId: string): Promise<ModuleWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("modules").delete().eq("id", moduleId).select("id");
  if (error) return writeError(error, "Eliminazione del modulo");
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}

export async function reorderModules(
  parentId: string | null,
  ids: string[],
): Promise<ModuleWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reorder_modules", {
    // La funzione accetta null per i moduli principali: il tipo generato non lo sa.
    p_parent_id: parentId as string,
    p_ids: ids,
  });
  if (error) return writeError(error, "Riordino dei moduli");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Sblocchi per cliente (A-06, A-07): solo tramite le funzioni che scrivono lo storico.
// ---------------------------------------------------------------------------

export type ModuleAccessResult =
  | { ok: true; changed: number }
  | { ok: false; reason: "not_found" | "not_switchable" | "not_allowed" };

function accessError(error: DbError, what: string): ModuleAccessResult {
  switch (error.code) {
    case "P0002":
      return { ok: false, reason: "not_found" };
    case "22023":
      return { ok: false, reason: "not_switchable" };
    case "42501":
      return { ok: false, reason: "not_allowed" };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

/** Moduli sbloccati per il cliente, con la data di sblocco. */
export async function listModuleAccess(clientId: string): Promise<Map<string, string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("module_access")
    .select("module_id, unlocked_at")
    .eq("client_id", clientId);
  if (error) throw new Error(`Lettura degli sblocchi non riuscita: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.module_id, row.unlocked_at]));
}

export async function setModuleAccess(input: {
  clientId: string;
  moduleId: string;
  unlocked: boolean;
}): Promise<ModuleAccessResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("set_module_access", {
    p_client_id: input.clientId,
    p_module_id: input.moduleId,
    p_unlocked: input.unlocked,
  });
  if (error) return accessError(error, input.unlocked ? "Sblocco" : "Blocco");
  return { ok: true, changed: data ?? 0 };
}

export async function unlockAllModules(clientId: string): Promise<ModuleAccessResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("unlock_all_modules", { p_client_id: clientId });
  if (error) return accessError(error, "Sblocco di tutti i moduli");
  return { ok: true, changed: data ?? 0 };
}

export type ClientProgressSummary = {
  openModules: number;
  totalModules: number;
  seenVideos: number;
  totalVideos: number;
};

/** Moduli e video visti di ogni cliente, per l'elenco (A-01). */
export async function listClientProgress(): Promise<Map<string, ClientProgressSummary>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("client_progress_summary");
  if (error) throw new Error(`Lettura dell'avanzamento non riuscita: ${error.message}`);
  return new Map(
    (data ?? []).map((row) => [
      row.client_id,
      {
        openModules: row.unlocked_modules,
        totalModules: row.total_modules,
        seenVideos: row.seen_videos,
        totalVideos: row.total_videos,
      },
    ]),
  );
}

/** Moduli sbloccati per il cliente che chiede (la RLS mostra solo i suoi). */
export async function listOwnUnlockedModules(): Promise<Set<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("module_access").select("module_id");
  if (error) throw new Error(`Lettura degli sblocchi non riuscita: ${error.message}`);
  return new Set((data ?? []).map((row) => row.module_id));
}
