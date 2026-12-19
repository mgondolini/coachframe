import "server-only";

import type { ModuleRow } from "@/lib/modules";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type DbError = { code: string; message: string };

export type ModuleWriteFailure = {
  ok: false;
  reason: "not_found" | "not_empty" | "too_deep" | "stale" | "not_allowed";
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
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

/** Tutti i moduli e sottomoduli (la RLS li mostra agli utenti attivi). */
export async function listModules(): Promise<ModuleRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("modules")
    .select("id, parent_id, title, description, always_included, position")
    .order("position");
  if (error) throw new Error(`Lettura dei moduli non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    title: row.title,
    description: row.description,
    alwaysIncluded: row.always_included,
    position: row.position,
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
