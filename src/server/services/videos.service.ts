import "server-only";

import type { VideoStatus } from "@/lib/constants";
import { parseYouTubeId, youtubeThumbnailUrl } from "@/lib/youtube";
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
