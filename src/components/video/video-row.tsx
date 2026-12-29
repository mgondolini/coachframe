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
  /** Il video in riproduzione, nell'elenco accanto al player: riga evidenziata. */
  current?: boolean;
  /** compact: elenco accanto al player, con cerchio e anteprima più piccoli (V-04). */
  size?: "default" | "compact";
};

/**
 * Video nella sezione di un modulo: numero d'ordine (spunta se visto), anteprima con la
 * durata, titolo, stato e "Nuovo" (V-02, V-04, V-05).
 */
export function VideoRow({
  video,
  upNext = false,
  current = false,
  size = "default",
}: VideoRowProps) {
  const t = useTranslations("videos.client.module");
  const tClient = useTranslations("videos.client");
  const format = useFormatter();
  const compact = size === "compact";
  const duration = video.durationSeconds ? formatDuration(video.durationSeconds) : null;
  const status = current
    ? tClient("playing")
    : video.seen
      ? duration && !compact
        ? t("watchedWithDuration", { duration })
        : t("watched")
      : upNext
        ? t("upNext")
        : (duration ??
          tClient("addedOn", { date: format.dateTime(new Date(video.publishedAt), "dayMonth") }));
  const highlighted = current || upNext;

  return (
    <Link
      href={`/app/video/guarda/${video.id}`}
      aria-current={current ? "true" : undefined}
      className={cn(
        "relative flex min-h-11 items-center rounded-2xl p-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
        compact ? "gap-3" : "gap-3 sm:gap-4",
        highlighted && "bg-secondary hover:bg-secondary/80",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full font-semibold tabular-nums",
          compact ? "size-[22px] text-[11px]" : "size-8 text-sm",
          video.seen
            ? "bg-brand text-brand-foreground"
            : highlighted
              ? "bg-secondary text-ink ring-2 ring-brand"
              : "border border-brand text-brand",
        )}
      >
        {video.seen ? (
          <Check className={compact ? "size-3" : "size-4"} strokeWidth={3} />
        ) : (
          video.number
        )}
      </span>
      <VideoThumbnail
        youtubeId={video.youtubeId}
        durationSeconds={video.durationSeconds}
        className={cn("shrink-0", compact ? "w-28" : "w-24 sm:w-32")}
      />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="sr-only">{t("number", { number: video.number })}</span>
        <span
          className={cn(
            "font-medium wrap-anywhere text-foreground",
            compact && "line-clamp-2 text-sm leading-5",
          )}
        >
          {video.title}
        </span>
        <span
          className={cn(
            "flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground",
            compact ? "text-xs" : "text-sm",
          )}
        >
          <span className={cn(current && "font-medium text-brand")}>{status}</span>
          {video.isNew ? <Badge variant="new">{tClient("new")}</Badge> : null}
        </span>
      </span>
    </Link>
  );
}
