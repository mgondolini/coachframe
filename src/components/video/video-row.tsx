import { Check } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { SectionVideo } from "@/lib/client-videos";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/youtube";

import { VideoThumbnail } from "./video-thumbnail";

type VideoRowProps = {
  video: SectionVideo;
  /** Il prossimo video da guardare del modulo: riga evidenziata. */
  upNext?: boolean;
};

/**
 * Video nella sezione di un modulo: numero d'ordine (spunta se visto), anteprima con la
 * durata, titolo, stato e "Nuovo" (V-02, V-05).
 */
export function VideoRow({ video, upNext = false }: VideoRowProps) {
  const t = useTranslations("videos.client.module");
  const tClient = useTranslations("videos.client");
  const format = useFormatter();
  const duration = video.durationSeconds ? formatDuration(video.durationSeconds) : null;
  const status = video.seen
    ? duration
      ? t("watchedWithDuration", { duration })
      : t("watched")
    : upNext
      ? t("upNext")
      : (duration ??
        tClient("addedOn", { date: format.dateTime(new Date(video.publishedAt), "dayMonth") }));

  return (
    <Link
      href={`/app/video/guarda/${video.id}`}
      className={cn(
        "relative flex min-h-11 items-center gap-3 rounded-2xl p-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-4",
        upNext && "bg-secondary hover:bg-secondary/80",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
          video.seen
            ? "bg-brand text-brand-foreground"
            : upNext
              ? "bg-primary text-primary-foreground"
              : "border border-brand text-brand",
        )}
      >
        {video.seen ? <Check className="size-4" strokeWidth={3} /> : video.number}
      </span>
      <VideoThumbnail
        youtubeId={video.youtubeId}
        durationSeconds={video.durationSeconds}
        className="w-24 shrink-0 sm:w-32"
      />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="sr-only">{t("number", { number: video.number })}</span>
        <span className="font-medium wrap-anywhere text-foreground">{video.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>{status}</span>
          {video.isNew ? <Badge variant="peach">{tClient("new")}</Badge> : null}
        </span>
      </span>
    </Link>
  );
}
