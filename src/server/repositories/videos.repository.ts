import "server-only";

import type { LibraryVideo, VideoView } from "@/lib/client-videos";
import type { VideoStatus } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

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
  youtubeTitle: string;
  youtubeChannel: string;
  thumbnailUrl: string | null;
  /** JSON di Tiptap così come è salvato: lo controlla chi lo usa. */
  note: Json | null;
  isWelcome: boolean;
};

export type VideoWriteResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; reason: "module_not_found" | "stale" | "not_allowed" };

/** Video di un modulo nell'ordine scelto, bozze comprese (per lo staff). */
export async function listVideosByModule(moduleId: string): Promise<VideoRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      "id, module_id, title, youtube_id, status, duration_seconds, position, published_at, created_at, youtube_title, youtube_channel, thumbnail_url, note, is_welcome",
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
    youtubeTitle: row.youtube_title,
    youtubeChannel: row.youtube_channel,
    thumbnailUrl: row.thumbnail_url,
    note: row.note,
    isWelcome: row.is_welcome,
  }));
}

/** "Aperto da N clienti" per i video di un modulo. */
export async function countOpensByVideo(moduleId: string): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("video_open_counts", { p_module_id: moduleId });
  if (error) throw new Error(`Conteggio delle aperture non riuscito: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.video_id, row.clients]));
}

/** Campi che la coach salva dalla modale; titolo, canale e anteprima vengono da oEmbed. */
export type VideoWrite = {
  moduleId: string;
  title: string;
  youtubeId: string;
  youtubeTitle: string;
  youtubeChannel: string;
  thumbnailUrl: string | null;
  note: Json | null;
  status: VideoStatus;
  isWelcome: boolean;
};

function toColumns(input: VideoWrite) {
  return {
    module_id: input.moduleId,
    title: input.title,
    youtube_id: input.youtubeId,
    youtube_title: input.youtubeTitle,
    youtube_channel: input.youtubeChannel,
    thumbnail_url: input.thumbnailUrl,
    note: input.note,
    status: input.status,
    is_welcome: input.isWelcome,
  };
}

function writeError(error: { code: string; message: string }, what: string) {
  if (error.code === "23503") return { ok: false as const, reason: "module_not_found" as const };
  if (error.code === "42501") return { ok: false as const, reason: "not_allowed" as const };
  throw new Error(`${what} non riuscita: ${error.message}`);
}

export async function createVideo(input: VideoWrite): Promise<VideoWriteResult<{ id: string }>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .insert(toColumns(input))
    .select("id")
    .single();
  if (error) return writeError(error, "Creazione del video");
  return { ok: true, id: data.id };
}

export async function updateVideo(
  videoId: string,
  input: VideoWrite,
): Promise<VideoWriteResult | { ok: false; reason: "not_found" }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .update(toColumns(input))
    .eq("id", videoId)
    .select("id");
  if (error) return writeError(error, "Modifica del video");
  if (!data?.length) return { ok: false, reason: "not_found" };
  return { ok: true };
}

/** Elimina il video; le aperture dei clienti se ne vanno con lui. */
export async function deleteVideo(
  videoId: string,
): Promise<{ ok: true; moduleId: string } | { ok: false; reason: "not_found" }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .delete()
    .eq("id", videoId)
    .select("module_id");
  if (error) throw new Error(`Eliminazione del video non riuscita: ${error.message}`);
  const row = data?.[0];
  return row ? { ok: true, moduleId: row.module_id } : { ok: false, reason: "not_found" };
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

// ---------------------------------------------------------------------------
// Area cliente (V-01…V-08): la RLS restituisce solo i video pubblicati dei moduli aperti
// per il cliente. Titoli e id dei moduli bloccati non arrivano qui.
// ---------------------------------------------------------------------------

/** Video che il cliente può vedere, senza la nota. */
export async function listVisibleVideos(): Promise<LibraryVideo[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .select(
      "id, module_id, title, youtube_id, duration_seconds, published_at, position, is_welcome",
    )
    .eq("status", "published")
    .order("position");
  if (error) throw new Error(`Lettura dei video non riuscita: ${error.message}`);
  return (data ?? []).flatMap((row) =>
    row.published_at
      ? [
          {
            id: row.id,
            moduleId: row.module_id,
            title: row.title,
            youtubeId: row.youtube_id,
            durationSeconds: row.duration_seconds,
            publishedAt: row.published_at,
            position: row.position,
            isWelcome: row.is_welcome,
          },
        ]
      : [],
  );
}

/** Nota della coach di un video visibile (JSON da controllare), o null se non è visibile. */
export async function getVisibleVideoNote(id: string): Promise<{ note: Json | null } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("videos")
    .select("note")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`Lettura del video non riuscita: ${error.message}`);
  return data ? { note: data.note } : null;
}

/** Aperture del cliente che chiede (la RLS mostra solo le sue). */
export async function listOwnViews(): Promise<Map<string, VideoView>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("video_views")
    .select("video_id, completed, last_position_seconds, updated_at");
  if (error) throw new Error(`Lettura delle aperture non riuscita: ${error.message}`);
  return new Map(
    (data ?? []).map((row) => [
      row.video_id,
      {
        completed: row.completed,
        positionSeconds: row.last_position_seconds,
        updatedAt: row.updated_at,
      },
    ]),
  );
}

/** Apertura, posizione e durata dal player (V-06). false se il video non è visibile. */
export async function saveVideoProgress(input: {
  videoId: string;
  positionSeconds: number | null;
  durationSeconds: number | null;
}): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_video_progress", {
    p_video_id: input.videoId,
    // La funzione accetta null: il tipo generato non lo sa.
    p_position: input.positionSeconds as number,
    p_duration: input.durationSeconds as number,
  });
  if (!error) return true;
  if (error.code === "P0002" || error.code === "42501") return false;
  throw new Error(`Salvataggio dell'avanzamento non riuscito: ${error.message}`);
}

/** Clienti che vedono il modulo: la N di "Avvisa i clienti". Solo staff. */
export async function moduleAudienceCount(moduleId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("module_audience_count", { p_module_id: moduleId });
  if (error) throw new Error(`Conteggio dei clienti del modulo non riuscito: ${error.message}`);
  return data ?? 0;
}

/** "Avvisa i clienti": una notifica a ogni cliente che vede il modulo del video pubblicato. */
export async function notifyNewVideo(videoId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("notify_new_video", { p_video_id: videoId });
  if (error) throw new Error(`Avviso del nuovo video non riuscito: ${error.message}`);
  return data ?? 0;
}
