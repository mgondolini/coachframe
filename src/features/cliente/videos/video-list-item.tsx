import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { VideoItem } from "@/lib/client-videos";
import { cn } from "@/lib/utils";

import { VideoThumbnail } from "@/components/video/video-thumbnail";

type VideoListItemProps = {
  video: VideoItem;
  /** Mostra il sottomodulo prima della data (pagina del modulo principale, ricerca). */
  showPlace?: "submodule" | "path";
  current?: boolean;
  /** Anteprima più piccola, per la colonna "In questo modulo". */
  compact?: boolean;
};

/** Video in un elenco: anteprima, titolo, data, "Nuovo" e la spunta se l'ha già visto. */
export function VideoListItem({
  video,
  showPlace,
  current = false,
  compact = false,
}: VideoListItemProps) {
  const t = useTranslations("videos.client");
  const format = useFormatter();
  const date = format.dateTime(new Date(video.publishedAt), "dayMonth");
  const place =
    showPlace === "path"
      ? video.path.join(" › ")
      : showPlace === "submodule"
        ? video.submoduleTitle
        : null;

  return (
    <Link
      href={`/app/video/guarda/${video.id}`}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-4 rounded-2xl p-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
        current && "bg-secondary",
      )}
    >
      <VideoThumbnail
        youtubeId={video.youtubeId}
        durationSeconds={video.durationSeconds}
        className={cn("shrink-0", compact ? "w-24" : "w-28 sm:w-36")}
      />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="font-medium text-foreground">{video.title}</span>
        <span className="text-sm text-muted-foreground">{place ? `${place} · ${date}` : date}</span>
        <span className="flex flex-wrap gap-1.5">
          {current ? <Badge variant="secondary">{t("playing")}</Badge> : null}
          {video.isNew ? <Badge variant="peach">{t("new")}</Badge> : null}
        </span>
      </span>
      {video.seen ? (
        <CircleCheck aria-label={t("seen")} role="img" className="size-6 shrink-0 text-brand" />
      ) : null}
    </Link>
  );
}
