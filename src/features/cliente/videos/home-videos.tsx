import { Play } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VideoItem } from "@/lib/client-videos";

import { VideoThumbnail } from "@/components/video/video-thumbnail";

type HomeVideosProps = {
  continueWatching: VideoItem | null;
  newVideos: VideoItem[];
  newCount: number;
};

/** Home del cliente (H-01): "Continua a guardare" e "Nuovi video". */
export function HomeVideos({ continueWatching: video, newVideos, newCount }: HomeVideosProps) {
  const t = useTranslations("home.client");
  const allLink = (
    <Link
      href="/app/video"
      className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
    >
      {newCount > 0 ? t("allVideosNew", { count: newCount }) : t("allVideos")}
    </Link>
  );
  const remaining =
    video?.durationSeconds && video.durationSeconds > video.positionSeconds
      ? Math.max(1, Math.round((video.durationSeconds - video.positionSeconds) / 60))
      : null;

  return (
    <div className="flex flex-col gap-8">
      {video ? (
        <section aria-labelledby="continua" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="continua" className="text-lg font-semibold text-foreground">
              {t("continueWatching")}
            </h2>
            {allLink}
          </div>
          <div className="grid gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <VideoThumbnail youtubeId={video.youtubeId} durationSeconds={video.durationSeconds} />
            <div className="flex flex-col justify-center gap-2">
              <span className="text-sm text-muted-foreground">{video.path.join(" › ")}</span>
              <span className="text-lg font-semibold text-foreground">{video.title}</span>
              {video.durationSeconds ? (
                <ProgressBar
                  label={t("progressLabel", { title: video.title })}
                  text={remaining ? t("minutesLeft", { count: remaining }) : undefined}
                  value={(video.positionSeconds / video.durationSeconds) * 100}
                />
              ) : null}
              <Button asChild className="min-h-11 self-start">
                <Link href={`/app/video/guarda/${video.id}`}>
                  <Play aria-hidden data-icon="inline-start" />
                  {t("resume")}
                  <span className="sr-only">: {video.title}</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {newVideos.length ? (
        <section aria-labelledby="nuovi-video" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="nuovi-video" className="text-lg font-semibold text-foreground">
              {t("newVideos")}
            </h2>
            {video ? null : allLink}
          </div>
          <ul className="grid gap-4 sm:grid-cols-3">
            {newVideos.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/app/video/guarda/${item.id}`}
                  className="flex min-h-11 flex-col gap-2 rounded-2xl p-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <VideoThumbnail
                    youtubeId={item.youtubeId}
                    durationSeconds={item.durationSeconds}
                  />
                  <Badge variant="peach" className="self-start">
                    {t("new")}
                  </Badge>
                  <span className="text-sm text-muted-foreground">{item.path.join(" · ")}</span>
                  <span className="font-medium text-foreground">{item.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
