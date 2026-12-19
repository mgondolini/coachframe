import { ChevronRight, Lock } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import type { Counts } from "@/lib/client-videos";

type OpenModuleCardProps = {
  href: string;
  title: string;
  /** Numero di sottomoduli: solo per i moduli principali. */
  submodules?: number;
  counts: Counts;
};

/** Modulo aperto: numero di video, "N nuovi" e "X di Y visti" (V-01). */
export function OpenModuleCard({ href, title, submodules = 0, counts }: OpenModuleCardProps) {
  const t = useTranslations("videos.client");
  const summary =
    submodules > 0
      ? t("moduleSummaryWithSubs", { submodules, videos: counts.videos })
      : t("videoCount", { count: counts.videos });
  return (
    <Link
      href={href}
      className="flex min-h-11 flex-col gap-3 rounded-2xl border bg-card p-4 outline-none hover:border-brand focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-semibold text-foreground">{title}</span>
          <span className="text-sm text-muted-foreground">{summary}</span>
        </span>
        <span className="flex items-center gap-2">
          {counts.newVideos > 0 ? (
            <Badge variant="peach">{t("newCount", { count: counts.newVideos })}</Badge>
          ) : null}
          <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
        </span>
      </span>
      {counts.videos > 0 ? (
        <ProgressBar
          label={t("progressLabel", { module: title })}
          text={t("seenCount", { seen: counts.seen, total: counts.videos })}
          value={(counts.seen / counts.videos) * 100}
        />
      ) : null}
    </Link>
  );
}

type LockedModuleCardProps = {
  title: string;
  /** Link WhatsApp verso la coach; senza, solo il testo. */
  askHref: string | null;
};

/** Modulo non sbloccato (V-03): niente titoli né numero dei video. */
export function LockedModuleCard({ title, askHref }: LockedModuleCardProps) {
  const t = useTranslations("videos.client");
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-dashed bg-muted/50 p-4">
      <span className="flex items-center justify-between gap-3">
        <span className="font-semibold text-foreground">{title}</span>
        <Badge variant="outline">
          <Lock aria-hidden />
          {t("locked")}
        </Badge>
      </span>
      <span className="text-sm text-muted-foreground">{t("notIncluded")}</span>
      <AskCoachLink href={askHref} />
    </div>
  );
}

/** "Chiedi alla coach come sbloccarlo": WhatsApp finché non c'è la chat (fase 4). */
export function AskCoachLink({ href }: { href: string | null }) {
  const t = useTranslations("videos.client");
  if (!href) return <span className="text-sm text-foreground">{t("askCoachNoPhone")}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center self-start font-medium text-brand underline-offset-4 hover:underline"
    >
      {t("askCoach")}
      <span className="sr-only">{t("opensWhatsApp")}</span>
    </a>
  );
}
