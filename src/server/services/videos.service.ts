import "server-only";

import { cache } from "react";

import {
  buildLibrary,
  continueWatching,
  type Library,
  type LibrarySubmodule,
  type LibraryTopic,
  newVideos,
  nextVideo,
  resumeFrom,
  searchVideos,
  type VideoItem,
  videosOfModule,
  type VideoView,
} from "@/lib/client-videos";
import type { VideoStatus } from "@/lib/constants";
import { buildModuleTree, type ModuleNode } from "@/lib/modules";
import { type RichDoc, richDocSchema } from "@/lib/rich-text";
import { parseYouTubeId, youtubeThumbnailUrl, youtubeWatchUrl } from "@/lib/youtube";
import * as modulesRepository from "@/server/repositories/modules.repository";
import * as videosRepository from "@/server/repositories/videos.repository";
import type { VideoWrite } from "@/server/repositories/videos.repository";
import type { UpdateVideoOutput, VideoOutput } from "@/server/validation/videos.schema";

export type AdminVideo = {
  id: string;
  moduleId: string;
  title: string;
  youtubeId: string;
  youtubeTitle: string;
  youtubeChannel: string;
  thumbnailUrl: string;
  status: VideoStatus;
  durationSeconds: number | null;
  /** Data mostrata nella colonna "Aggiunto": la pubblicazione, o la creazione per le bozze. */
  date: string;
  openedBy: number;
  note: RichDoc | null;
};

/** Nota salvata, controllata di nuovo: un JSON non valido non si mostra. */
function storedNote(value: unknown): RichDoc | null {
  if (value === null || value === undefined) return null;
  const parsed = richDocSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Tabella dei video di un modulo (A-08), con "Aperto da N clienti" e i dati per modificarli. */
export async function listModuleVideos(moduleId: string): Promise<AdminVideo[]> {
  const [videos, opens] = await Promise.all([
    videosRepository.listVideosByModule(moduleId),
    videosRepository.countOpensByVideo(moduleId),
  ]);
  return videos.map((video) => ({
    id: video.id,
    moduleId: video.moduleId,
    title: video.title,
    youtubeId: video.youtubeId,
    youtubeTitle: video.youtubeTitle,
    youtubeChannel: video.youtubeChannel,
    thumbnailUrl: video.thumbnailUrl ?? youtubeThumbnailUrl(video.youtubeId),
    status: video.status,
    durationSeconds: video.durationSeconds,
    date: video.publishedAt ?? video.createdAt,
    openedBy: opens.get(video.id) ?? 0,
    note: storedNote(video.note),
  }));
}

// ---------------------------------------------------------------------------
// Verifica del link (A-10): oEmbed di YouTube, senza chiave API. A YouTube arriva solo il
// link del video. Nei test e2e l'indirizzo si cambia con YOUTUBE_OEMBED_URL.
// ---------------------------------------------------------------------------

const OEMBED_URL = process.env.YOUTUBE_OEMBED_URL ?? "https://www.youtube.com/oembed";
const THUMBNAIL = /^https:\/\/i\.ytimg\.com\/[A-Za-z0-9_./-]+$/;

export type YouTubeVideo = {
  youtubeId: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
};

export type VerifyOutcome =
  | ({ ok: true } & YouTubeVideo)
  | { ok: false; reason: "invalid" | "not_found" | "not_embeddable" | "unavailable" };

/**
 * Risposte di oEmbed: 401 e 403 per un video privato o con l'incorporamento disattivato
 * (YouTube non dice quale dei due), 404 e 400 per un video rimosso o inesistente.
 */
async function fetchOEmbed(youtubeId: string): Promise<VerifyOutcome> {
  const url = `${OEMBED_URL}?format=json&url=${encodeURIComponent(youtubeWatchUrl(youtubeId))}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  if (response.status === 401 || response.status === 403) {
    return { ok: false, reason: "not_embeddable" };
  }
  if (response.status >= 400 && response.status < 500) return { ok: false, reason: "not_found" };
  if (!response.ok) return { ok: false, reason: "unavailable" };

  const body: unknown = await response.json().catch(() => null);
  if (!body || typeof body !== "object") return { ok: false, reason: "unavailable" };
  const fields = body as Record<string, unknown>;
  const title = typeof fields.title === "string" ? fields.title.trim() : "";
  if (!title) return { ok: false, reason: "not_found" };
  const channel = typeof fields.author_name === "string" ? fields.author_name.trim() : "";
  const thumbnail = typeof fields.thumbnail_url === "string" ? fields.thumbnail_url : "";
  return {
    ok: true,
    youtubeId,
    title: title.slice(0, 300),
    channel: channel.slice(0, 200),
    thumbnailUrl: THUMBNAIL.test(thumbnail) ? thumbnail : youtubeThumbnailUrl(youtubeId),
  };
}

/** Link incollato nella modale: id dal link (watch, youtu.be, shorts), poi oEmbed. */
export async function verifyYouTubeLink(url: string): Promise<VerifyOutcome> {
  const youtubeId = parseYouTubeId(url);
  if (!youtubeId) return { ok: false, reason: "invalid" };
  return fetchOEmbed(youtubeId);
}

export type SaveVideoOutcome =
  | { ok: true; id: string }
  | {
      ok: false;
      reason:
        | "module_not_found"
        | "not_allowed"
        | "not_found"
        | "stale"
        | Exclude<(VerifyOutcome & { ok: false })["reason"], "invalid">;
    };

/**
 * Salva dalla modale. Il video si verifica di nuovo su YouTube: così titolo originale,
 * canale e anteprima vengono sempre da oEmbed e un video diventato privato non passa.
 */
async function withYouTube(
  input: VideoOutput,
): Promise<{ ok: true; video: VideoWrite } | (VerifyOutcome & { ok: false })> {
  const youtube = await fetchOEmbed(input.youtubeId);
  if (!youtube.ok) return youtube;
  return {
    ok: true,
    video: {
      moduleId: input.moduleId,
      title: input.title,
      youtubeId: input.youtubeId,
      youtubeTitle: youtube.title,
      youtubeChannel: youtube.channel,
      thumbnailUrl: youtube.thumbnailUrl,
      note: input.note,
      status: input.status,
    },
  };
}

/** L'id arriva già controllato dallo schema: "invalid" qui vuol dire video non trovato. */
function verifyFailure(outcome: VerifyOutcome & { ok: false }): SaveVideoOutcome {
  return { ok: false, reason: outcome.reason === "invalid" ? "not_found" : outcome.reason };
}

export async function createVideo(input: VideoOutput): Promise<SaveVideoOutcome> {
  const checked = await withYouTube(input);
  if (!checked.ok) return verifyFailure(checked);
  const result = await videosRepository.createVideo(checked.video);
  if (result.ok) await notifyIfAsked(result.id, input);
  return result;
}

export async function updateVideo(input: UpdateVideoOutput): Promise<SaveVideoOutcome> {
  const checked = await withYouTube(input);
  if (!checked.ok) return verifyFailure(checked);
  const result = await videosRepository.updateVideo(input.videoId, checked.video);
  if (!result.ok) return result;
  await notifyIfAsked(input.videoId, input);
  return { ok: true, id: input.videoId };
}

/** "Avvisa i clienti" spuntata su un video pubblicato: notifica a chi vede il modulo. */
async function notifyIfAsked(videoId: string, input: VideoOutput): Promise<void> {
  if (input.notifyClients && input.status === "published") {
    await videosRepository.notifyNewVideo(videoId);
  }
}

export const moduleAudienceCount = videosRepository.moduleAudienceCount;

export async function deleteVideo(videoId: string) {
  return videosRepository.deleteVideo(videoId);
}

export async function reorderVideos(
  moduleId: string,
  ids: string[],
): Promise<videosRepository.VideoWriteResult> {
  return videosRepository.reorderVideos(moduleId, ids);
}

// ---------------------------------------------------------------------------
// Area cliente (V-01…V-08, H-01). Tutto passa dalla RLS: qui arrivano solo i video dei
// moduli aperti per il cliente.
// ---------------------------------------------------------------------------

export type ClientLibrary = Library & { tree: ModuleNode[]; views: ReadonlyMap<string, VideoView> };

/** Moduli, video e aperture del cliente, una volta per richiesta. */
export const getClientLibrary = cache(async (): Promise<ClientLibrary> => {
  const [rows, unlocked, videos, views] = await Promise.all([
    modulesRepository.listModules(),
    modulesRepository.listOwnUnlockedModules(),
    videosRepository.listVisibleVideos(),
    videosRepository.listOwnViews(),
  ]);
  const tree = buildModuleTree(rows);
  return { ...buildLibrary({ tree, unlocked, videos, views, now: new Date() }), tree, views };
});

export type ClientModulePage =
  | { kind: "locked"; id: string; title: string; description: string; topic: LibraryTopic | null }
  | {
      kind: "open";
      id: string;
      title: string;
      description: string;
      /** Tema del modulo principale: un sottomodulo lo prende dal genitore. */
      topic: LibraryTopic | null;
      /** Modulo principale, per un sottomodulo. */
      parent: { id: string; title: string } | null;
      children: LibrarySubmodule[];
      videos: VideoItem[];
    };

/** Pagina di un modulo o sottomodulo (V-02). Un modulo bloccato mostra solo il lucchetto. */
export async function getClientModule(moduleId: string): Promise<ClientModulePage | null> {
  const library = await getClientLibrary();
  for (const root of library.modules) {
    const node = library.tree.find((item) => item.id === root.id);
    const child = node?.children.find((item) => item.id === moduleId);
    if (root.id !== moduleId && !child) continue;
    if (!root.open) {
      return {
        kind: "locked",
        id: root.id,
        title: root.title,
        description: root.description,
        topic: root.topic,
      };
    }
    return {
      kind: "open",
      id: moduleId,
      title: child?.title ?? root.title,
      description: child?.description ?? root.description,
      topic: root.topic,
      parent: child ? { id: root.id, title: root.title } : null,
      children: child ? [] : root.children,
      videos: videosOfModule(library.videos, moduleId, library.tree),
    };
  }
  return null;
}

export type ClientVideoPage = {
  video: VideoItem;
  note: RichDoc | null;
  /** Modulo da cui si arriva: il sottomodulo, se il video è in un sottomodulo. */
  module: { id: string; title: string };
  root: { id: string; title: string };
  list: VideoItem[];
  next: VideoItem | null;
  resumeFrom: number;
};

/** Pagina di riproduzione (V-04). null se il video non c'è o non è visibile. */
export async function getClientVideo(videoId: string): Promise<ClientVideoPage | null> {
  const library = await getClientLibrary();
  const video = library.videos.find((item) => item.id === videoId);
  if (!video) return null;
  const stored = await videosRepository.getVisibleVideoNote(videoId);
  if (!stored) return null;
  const note = storedNote(stored.note);
  const root = library.tree.find(
    (node) => node.id === video.moduleId || node.children.some((c) => c.id === video.moduleId),
  );
  if (!root) return null;
  const sub = root.children.find((child) => child.id === video.moduleId);
  const list = videosOfModule(library.videos, video.moduleId, library.tree);
  return {
    video,
    note,
    module: sub ? { id: sub.id, title: sub.title } : { id: root.id, title: root.title },
    root: { id: root.id, title: root.title },
    list,
    next: nextVideo(list, video.id),
    resumeFrom: resumeFrom(video),
  };
}

/** Ricerca per titolo tra i video visibili (V-08). */
export async function searchClientVideos(query: string): Promise<VideoItem[]> {
  return searchVideos((await getClientLibrary()).videos, query);
}

/** Home del cliente (H-01): "Continua a guardare" e "Nuovi video". */
export async function getClientHomeVideos(): Promise<{
  continueWatching: VideoItem | null;
  newVideos: VideoItem[];
  newCount: number;
}> {
  const library = await getClientLibrary();
  return {
    continueWatching: continueWatching(library.videos, library.views),
    newVideos: newVideos(library.videos),
    newCount: library.videos.filter((video) => video.isNew).length,
  };
}

/** Il player salva apertura, posizione e durata (V-06). */
export const saveVideoProgress = videosRepository.saveVideoProgress;
