import { Play } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { VideoThumbnail } from "@/components/video/video-thumbnail";
import type { FeaturedVideo } from "@/lib/client-videos";
import { cn } from "@/lib/utils";

const HEADINGS = {
  welcome: "welcome",
  continue: "continueWatching",
  latest: "latest",
} as const;

/**
 * Card in cima alla pagina Video (V-01): video di benvenuto, "Continua a guardare" o
 * "Ultimo aggiunto". Tutta la card apre il video.
 */
export function FeaturedVideoCard({ featured }: { featured: FeaturedVideo }) {
  const t = useTranslations("videos.client");
  const { kind, video } = featured;
  const resuming = kind === "continue";
  const remaining =
    resuming && video.durationSeconds && video.durationSeconds > video.positionSeconds
      ? Math.max(1, Math.round((video.durationSeconds - video.positionSeconds) / 60))
      : null;

  return (
    <section aria-labelledby="in-evidenza" className="flex flex-col gap-3">
      <h2 id="in-evidenza" className="text-lg font-semibold text-foreground">
        {t(HEADINGS[kind])}
      </h2>
      <Link
        href={`/app/video/guarda/${video.id}`}
        className="grid gap-4 rounded-2xl bg-brand p-4 text-brand-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <VideoThumbnail youtubeId={video.youtubeId} durationSeconds={video.durationSeconds} />
        <span className="flex flex-col justify-center gap-2">
          <span className="text-sm opacity-90">{video.path.join(" › ")}</span>
          {video.isNew ? (
            <Badge variant="peach" className="self-start">
              {t("new")}
            </Badge>
          ) : null}
          <span className="text-xl font-semibold">{video.title}</span>
          {resuming && video.durationSeconds ? (
            <ProgressBar
              tone="inverse"
              label={t("resumeProgress", { title: video.title })}
              text={remaining ? t("minutesLeft", { count: remaining }) : undefined}
              value={(video.positionSeconds / video.durationSeconds) * 100}
            />
          ) : null}
          {kind === "latest" ? null : (
            <span aria-hidden className={cn(buttonVariants(), "mt-1 self-start")}>
              <Play data-icon="inline-start" />
              {resuming ? t("resume") : t("watch")}
            </span>
          )}
        </span>
      </Link>
    </section>
  );
}
