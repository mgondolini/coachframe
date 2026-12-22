"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";

import { ProgressBar } from "@/components/progress-bar";
import type { Counts, ModuleSection } from "@/lib/client-videos";
import { cn } from "@/lib/utils";

import { usePlayerWide } from "./player-layout";
import { VideoRow } from "./video-row";

type ModulePlaylistProps = {
  title: string;
  counts: Counts;
  sections: ModuleSection[];
  /** Video in riproduzione. */
  currentId: string;
  className?: string;
};

/**
 * Elenco del modulo accanto al player (V-04): le stesse sezioni della pagina del modulo, ogni
 * video una volta sola. Accanto al player resta fermo mentre la pagina scorre e scorre al suo
 * interno; con lo schermo ampio sta sotto, con le righe su più colonne.
 */
export function ModulePlaylist({
  title,
  counts,
  sections,
  currentId,
  className,
}: ModulePlaylistProps) {
  const t = useTranslations("videos.client.player");
  const tModule = useTranslations("videos.client.module");
  const wide = usePlayerWide();
  const titleId = useId();
  const scroller = useRef<HTMLDivElement>(null);

  // All'apertura il video in riproduzione è visibile nell'elenco, senza muovere la pagina.
  useEffect(() => {
    const box = scroller.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !row || wide) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
  }, [currentId, wide]);

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex-col overflow-hidden rounded-3xl border bg-card",
        !wide && "lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start",
        className,
      )}
    >
      <div className="flex flex-col gap-3 border-b px-5 pt-5 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={titleId} className="font-semibold wrap-anywhere text-foreground">
            {title}
          </h2>
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("seenCount", { seen: counts.seen, total: counts.videos })}
          </span>
        </div>
        <ProgressBar
          label={tModule("progressLabel", { module: title })}
          value={counts.videos ? (counts.seen / counts.videos) * 100 : 0}
        />
      </div>
      <div
        ref={scroller}
        className={cn("relative flex min-h-0 flex-col gap-4 p-3", !wide && "overflow-y-auto")}
      >
        {sections.map((section) => {
          const label =
            section.kind === "intro"
              ? tModule("introLabel")
              : t("submoduleSection", { index: section.index ?? 0, title: section.title });
          return (
            <section key={section.moduleId} aria-label={label} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 px-2 pb-1">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {label}
                </h3>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t("sectionCount", { seen: section.seen, total: section.videos })}
                </span>
              </div>
              <ul
                className={cn(
                  "gap-1",
                  wide ? "grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))]" : "flex flex-col",
                )}
              >
                {section.items.map((video) => (
                  <li key={video.id} className="min-w-0">
                    <VideoRow video={video} size="compact" current={video.id === currentId} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
