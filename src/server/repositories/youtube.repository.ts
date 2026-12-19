import "server-only";

import { youtubeWatchUrl } from "@/lib/youtube";

/**
 * oEmbed di YouTube (A-10): titolo e anteprima di un video, senza chiave API. A YouTube
 * arriva solo il link del video. Nei test e2e l'indirizzo si cambia con YOUTUBE_OEMBED_URL.
 */
const OEMBED_URL = process.env.YOUTUBE_OEMBED_URL ?? "https://www.youtube.com/oembed";

export type OEmbedResult =
  | { ok: true; title: string; thumbnailUrl: string | null }
  | { ok: false; reason: "not_found" | "unavailable" };

export async function fetchYouTubeOEmbed(youtubeId: string): Promise<OEmbedResult> {
  const url = `${OEMBED_URL}?format=json&url=${encodeURIComponent(youtubeWatchUrl(youtubeId))}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  // 400, 401 (privato), 403 (incorporamento vietato) e 404: il video non si può usare.
  if (response.status >= 400 && response.status < 500) return { ok: false, reason: "not_found" };
  if (!response.ok) return { ok: false, reason: "unavailable" };

  const body: unknown = await response.json().catch(() => null);
  if (!body || typeof body !== "object") return { ok: false, reason: "unavailable" };
  const { title, thumbnail_url: thumbnail } = body as Record<string, unknown>;
  if (typeof title !== "string" || title.trim() === "") return { ok: false, reason: "not_found" };
  return {
    ok: true,
    title: title.trim(),
    thumbnailUrl:
      typeof thumbnail === "string" && thumbnail.startsWith("https://") ? thumbnail : null,
  };
}
