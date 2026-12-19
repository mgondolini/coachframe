import { cn } from "@/lib/utils";
import { formatDuration, youtubeThumbnailUrl } from "@/lib/youtube";

type VideoThumbnailProps = {
  youtubeId: string;
  durationSeconds: number | null;
  className?: string;
};

/**
 * Anteprima 16:9 con la durata in basso a destra. Decorativa: il nome del link è il titolo,
 * e la durata è scritta anche nel testo della pagina di riproduzione.
 */
export function VideoThumbnail({ youtubeId, durationSeconds, className }: VideoThumbnailProps) {
  return (
    <span
      aria-hidden
      className={cn("relative block aspect-video overflow-hidden rounded-xl bg-muted", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube */}
      <img
        src={youtubeThumbnailUrl(youtubeId)}
        alt=""
        loading="lazy"
        className="size-full object-cover"
      />
      {durationSeconds ? (
        <span className="absolute right-1.5 bottom-1.5 rounded-md bg-foreground/85 px-1.5 py-0.5 text-xs font-medium text-white tabular-nums">
          {formatDuration(durationSeconds)}
        </span>
      ) : null}
    </span>
  );
}
