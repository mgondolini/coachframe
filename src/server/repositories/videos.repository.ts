import "server-only";

import type { VideoStatus } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type VideoRow = {
  id: string;
  moduleId: string;
  title: string;
  youtubeId: string;
  status: VideoStatus;
  durationSeconds: number | null;
  position: number;
  publishedAt: string | null;
  createdAt: string;
};

export type VideoWriteResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; reason: "module_not_found" | "stale" | "not_allowed" };

/** Video di un modulo nell'ordine scelto, bozze comprese (per lo staff). */
export async function listVideosByModule(moduleId: string): Promise<VideoRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      "id, module_id, title, youtube_id, status, duration_seconds, position, published_at, created_at",
    )
    .eq("module_id", moduleId)
    .order("position");
  if (error) throw new Error(`Lettura dei video non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    moduleId: row.module_id,
    title: row.title,
    youtubeId: row.youtube_id,
    status: row.status,
    durationSeconds: row.duration_seconds,
    position: row.position,
    publishedAt: row.published_at,
    createdAt: row.created_at,
  }));
}

/** "Aperto da N clienti" per i video di un modulo. */
export async function countOpensByVideo(moduleId: string): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("video_open_counts", { p_module_id: moduleId });
  if (error) throw new Error(`Conteggio delle aperture non riuscito: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.video_id, row.clients]));
}

export async function createVideo(input: {
  moduleId: string;
  title: string;
  youtubeId: string;
  note: string;
  status: VideoStatus;
}): Promise<VideoWriteResult<{ id: string }>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .insert({
      module_id: input.moduleId,
      title: input.title,
      youtube_id: input.youtubeId,
      note: input.note,
      status: input.status,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23503") return { ok: false, reason: "module_not_found" };
    if (error.code === "42501") return { ok: false, reason: "not_allowed" };
    throw new Error(`Creazione del video non riuscita: ${error.message}`);
  }
  return { ok: true, id: data.id };
}

export async function reorderVideos(moduleId: string, ids: string[]): Promise<VideoWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reorder_videos", { p_module_id: moduleId, p_ids: ids });
  if (error) {
    if (error.code === "P0001") return { ok: false, reason: "stale" };
    if (error.code === "42501") return { ok: false, reason: "not_allowed" };
    throw new Error(`Riordino dei video non riuscito: ${error.message}`);
  }
  return { ok: true };
}

/** Tutti i video, solo i campi per l'avanzamento di un cliente (A-06). */
export async function listVideosForProgress(): Promise<
  { id: string; moduleId: string; title: string; published: boolean }[]
> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("videos").select("id, module_id, title, status");
  if (error) throw new Error(`Lettura dei video non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    moduleId: row.module_id,
    title: row.title,
    published: row.status === "published",
  }));
}

/** Aperture dei video di un cliente: completato e ultimo aggiornamento. */
export async function listClientViews(
  clientId: string,
): Promise<{ videoId: string; completed: boolean; updatedAt: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("video_views")
    .select("video_id, completed, updated_at")
    .eq("client_id", clientId);
  if (error) throw new Error(`Lettura delle aperture non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    videoId: row.video_id,
    completed: row.completed,
    updatedAt: row.updated_at,
  }));
}
