"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/youtube";
import { saveVideoProgressAction } from "@/server/actions/videos.actions";

/** Ogni quanti secondi si salva la posizione mentre il video va (V-06). */
const SAVE_EVERY_MS = 10_000;

// Tipi minimi della IFrame API di YouTube: https://developers.google.com/youtube/iframe_api_reference
type YTPlayer = {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      videoId: string;
      width?: string;
      height?: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** Carica una sola volta lo script della IFrame API. */
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("IFrame API di YouTube non disponibile"));
    };
    document.head.append(script);
  });
  return apiPromise;
}

type YouTubePlayerProps = {
  videoId: string;
  youtubeId: string;
  title: string;
  /** Secondi da cui ripartire ("Riprendi"); 0 per partire dall'inizio. */
  startAt: number;
};

/**
 * Player incorporato da youtube-nocookie.com (V-06, V-07): salva l'apertura, la posizione
 * ogni 10 secondi, in pausa e quando si lascia la pagina, e il completamento oltre il 90%
 * (lo calcola il database).
 */
export function YouTubePlayer({ videoId, youtubeId, title, startAt }: YouTubePlayerProps) {
  const t = useTranslations("videos.client.player");
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [failed, setFailed] = useState(false);
  const [resumed, setResumed] = useState(startAt > 0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let ended = false;

    function save(position: number | null) {
      const current = player.current;
      const duration = current ? Math.round(current.getDuration()) : 0;
      void saveVideoProgressAction({
        videoId,
        positionSeconds: position === null ? null : Math.round(position),
        durationSeconds: duration > 0 ? duration : null,
      });
    }
    function saveCurrent() {
      if (player.current && !ended) save(player.current.getCurrentTime());
    }
    function onHide() {
      if (document.visibilityState === "hidden") saveCurrent();
    }

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !container.current) return;
        const target = document.createElement("div");
        container.current.replaceChildren(target);
        player.current = new YT.Player(target, {
          host: "https://www.youtube-nocookie.com",
          videoId: youtubeId,
          width: "100%",
          height: "100%",
          playerVars: { start: Math.floor(startAt), rel: 0, playsinline: 1 },
          events: {
            // Apertura: registra la prima volta e toglie il badge "Nuovo" (V-05).
            onReady: () => save(null),
            onStateChange: ({ data }) => {
              clearInterval(timer);
              if (data === YT.PlayerState.PLAYING) {
                ended = false;
                timer = setInterval(saveCurrent, SAVE_EVERY_MS);
              } else if (data === YT.PlayerState.PAUSED) {
                saveCurrent();
              } else if (data === YT.PlayerState.ENDED) {
                save(player.current?.getDuration() ?? null);
                ended = true;
                // Aggiorna la spunta nell'elenco del modulo.
                router.refresh();
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", saveCurrent);
    return () => {
      cancelled = true;
      clearInterval(timer);
      saveCurrent();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", saveCurrent);
      player.current?.destroy();
      player.current = null;
    };
  }, [videoId, youtubeId, startAt, router]);

  function restart() {
    player.current?.seekTo(0, true);
    player.current?.playVideo();
    setResumed(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={container}
        role="region"
        aria-label={t("label", { title })}
        className="aspect-video w-full overflow-hidden rounded-2xl bg-foreground [&_iframe]:size-full"
      >
        {failed ? (
          <p className="flex size-full items-center justify-center p-6 text-center text-white">
            {t("unavailable")}
          </p>
        ) : null}
      </div>
      {resumed ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{t("resumedFrom", { time: formatDuration(startAt) })}</span>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={restart}>
            <RotateCcw aria-hidden data-icon="inline-start" />
            {t("restart")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
