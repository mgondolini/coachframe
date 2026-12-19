import "server-only";

import { cache } from "react";

import {
  buildLibrary,
  continueWatching,
  type Library,
  type LibrarySubmodule,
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
import { parseYouTubeId, youtubeThumbnailUrl } from "@/lib/youtube";
import * as modulesRepository from "@/server/repositories/modules.repository";
import * as videosRepository from "@/server/repositories/videos.repository";
import * as youtubeRepository from "@/server/repositories/youtube.repository";
import type { AddVideoOutput } from "@/server/validation/videos.schema";

export type AdminVideo = {
  id: string;
  title: string;
  youtubeId: string;
  thumbnailUrl: string;
  status: VideoStatus;
  durationSeconds: number | null;
  /** Data mostrata nella colonna "Aggiunto": la pubblicazione, o la creazione per le bozze. */
  date: string;
  openedBy: number;
};

/** Tabella dei video di un modulo (A-08), con "Aperto da N clienti". */
export async function listModuleVideos(moduleId: string): Promise<AdminVideo[]> {
  const [videos, opens] = await Promise.all([
    videosRepository.listVideosByModule(moduleId),
    videosRepository.countOpensByVideo(moduleId),
  ]);
  return videos.map((video) => ({
    id: video.id,
    title: video.title,
    youtubeId: video.youtubeId,
    thumbnailUrl: youtubeThumbnailUrl(video.youtubeId),
    status: video.status,
    durationSeconds: video.durationSeconds,
    date: video.publishedAt ?? video.createdAt,
    openedBy: opens.get(video.id) ?? 0,
  }));
}

export type VerifyOutcome =
  | { ok: true; youtubeId: string; title: string; thumbnailUrl: string }
  | { ok: false; reason: "invalid" | "not_found" | "unavailable" };

/** "Verifica" (A-10): id dal link, poi titolo e anteprima da oEmbed. */
export async function verifyYouTubeLink(url: string): Promise<VerifyOutcome> {
  const youtubeId = parseYouTubeId(url);
  if (!youtubeId) return { ok: false, reason: "invalid" };
  const oembed = await youtubeRepository.fetchYouTubeOEmbed(youtubeId);
  if (!oembed.ok) return oembed;
  return {
    ok: true,
    youtubeId,
    title: oembed.title,
    thumbnailUrl: oembed.thumbnailUrl ?? youtubeThumbnailUrl(youtubeId),
  };
}

export async function createVideo(
  input: AddVideoOutput,
): Promise<videosRepository.VideoWriteResult<{ id: string }>> {
  return videosRepository.createVideo(input);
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
  | { kind: "locked"; id: string; title: string; description: string }
  | {
      kind: "open";
      id: string;
      title: string;
      description: string;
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
      return { kind: "locked", id: root.id, title: root.title, description: root.description };
    }
    return {
      kind: "open",
      id: moduleId,
      title: child?.title ?? root.title,
      description: child?.description ?? root.description,
      parent: child ? { id: root.id, title: root.title } : null,
      children: child ? [] : root.children,
      videos: videosOfModule(library.videos, moduleId, library.tree),
    };
  }
  return null;
}

export type ClientVideoPage = {
  video: VideoItem;
  note: string;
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
  const note = await videosRepository.getVisibleVideoNote(videoId);
  if (note === null) return null;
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
