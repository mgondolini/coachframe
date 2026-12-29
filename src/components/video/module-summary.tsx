import { CircleCheck, Play } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import type { Counts } from "@/lib/client-videos";

type ModuleSummaryProps = {
  title: string;
  counts: Counts;
  /** Primo video non visto nell'ordine del modulo; null se li ha visti tutti. */
  next: { id: string; title: string } | null;
};

/**
 * Riepilogo del modulo: "X di Y video visti", "N nuovi", barra dell'intero modulo e da dove
 * riprendere (V-02).
 */
export function ModuleSummary({ title, counts, next }: ModuleSummaryProps) {
  const t = useTranslations("videos.client.module");
  const tClient = useTranslations("videos.client");
  const seenText = t("seenOfTotal", { seen: counts.seen, total: counts.videos });

  return (
    <section
      aria-label={seenText}
      className="flex flex-col gap-4 rounded-3xl border bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{seenText}</p>
        {counts.newVideos > 0 ? (
          <Badge variant="new">{tClient("newCount", { count: counts.newVideos })}</Badge>
        ) : null}
      </div>
      <ProgressBar
        label={t("progressLabel", { module: title })}
        value={counts.videos ? (counts.seen / counts.videos) * 100 : 0}
      />
      {next ? (
        <Link
          href={`/app/video/guarda/${next.id}`}
          className="flex min-h-14 items-center gap-4 rounded-2xl bg-brand p-3 text-brand-foreground outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Play className="size-4 fill-current" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm opacity-90">
              {counts.seen > 0 ? t("continue") : t("start")}
            </span>
            <span className="font-semibold wrap-anywhere">{next.title}</span>
          </span>
        </Link>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-success p-3 text-foreground">
          <CircleCheck aria-hidden className="size-6 shrink-0 text-brand" />
          <span className="flex flex-col">
            <span className="font-semibold">{t("finished")}</span>
            <span className="text-sm">{t("finishedDescription")}</span>
          </span>
        </div>
      )}
    </section>
  );
}
