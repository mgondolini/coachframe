import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { z } from "zod";

import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModulePlaylist } from "@/components/video/module-playlist";
import { PlayerLayout, PlayerWideToggle } from "@/components/video/player-layout";
import { CoachNote } from "@/features/cliente/videos/coach-note";
import { VideoBreadcrumb } from "@/features/cliente/videos/video-breadcrumb";
import { VideoListItem } from "@/features/cliente/videos/video-list-item";
import { YouTubePlayer } from "@/features/cliente/videos/youtube-player";
import { sectionPosition } from "@/lib/client-videos";
import { requireUser } from "@/server/services/auth.service";
import { getClientModulePage } from "@/server/services/modules.service";
import { getClientVideo } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientVideoPlayer") };
}

async function PlayerView({ params }: Pick<PageProps<"/app/video/guarda/[id]">, "params">) {
  await requireUser(["client"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [page, t, tPlayer, tModule, format] = await Promise.all([
    getClientVideo(id),
    getTranslations("videos.client"),
    getTranslations("videos.client.player"),
    getTranslations("videos.client.module"),
    getFormatter(),
  ]);
  // Video inesistente, in bozza o di un modulo bloccato: la stessa pagina (V-07).
  if (!page) notFound();
  // Stesso caricamento della pagina del modulo (già in memoria per questa richiesta).
  const modulePage = await getClientModulePage(page.root.id);
  const contents = modulePage?.kind === "open" ? modulePage : null;
  const { video } = page;
  const seenInList = page.list.filter((item) => item.seen).length;
  const minutes = video.durationSeconds
    ? Math.max(1, Math.round(video.durationSeconds / 60))
    : null;
  const date = t("addedOn", { date: format.dateTime(new Date(video.publishedAt), "day") });
  const dateLine = minutes ? `${date} · ${t("minutes", { count: minutes })}` : date;
  const position = contents ? sectionPosition(contents.sections, video.id) : null;
  const nextButton = page.next ? (
    <Button asChild>
      <Link href={`/app/video/guarda/${page.next.id}`}>
        {t("next")}
        <span className="sr-only">: {page.next.title}</span>
        <ArrowRight aria-hidden data-icon="inline-end" />
      </Link>
    </Button>
  ) : null;

  return (
    <div data-page-width="wide" className="flex flex-col gap-6">
      <VideoBreadcrumb
        items={[
          { href: `/app/video/${page.root.id}`, label: page.root.title },
          ...(page.submodule
            ? [
                {
                  href: `/app/video/${page.root.id}#${page.submodule.anchor}`,
                  label: page.submodule.title,
                  mobileOnly: true,
                },
              ]
            : []),
          { label: video.title },
        ]}
      />
      <PlayerLayout
        aside={
          <>
            {/* Sotto lg: l'elenco di sempre. */}
            <section aria-labelledby="in-questo-modulo" className="flex flex-col gap-3 lg:hidden">
              <div className="flex items-baseline justify-between gap-2">
                <h2 id="in-questo-modulo" className="text-lg font-semibold text-foreground">
                  {t("inThisModule")}
                </h2>
                <span className="text-sm text-muted-foreground">
                  {t("seenCount", { seen: seenInList, total: page.list.length })}
                </span>
              </div>
              <ul className="flex flex-col gap-1">
                {page.list.map((item) => (
                  <li key={item.id}>
                    <VideoListItem video={item} current={item.id === video.id} compact />
                  </li>
                ))}
              </ul>
            </section>
            {contents ? (
              <ModulePlaylist
                title={contents.title}
                counts={contents.counts}
                sections={contents.sections}
                currentId={video.id}
                className="hidden lg:flex"
              />
            ) : null}
          </>
        }
      >
        <YouTubePlayer
          videoId={video.id}
          youtubeId={video.youtubeId}
          title={video.title}
          startAt={page.resumeFrom}
        />

        {/* Sotto lg: dettagli e "Video successivo" come prima. */}
        <div className="flex flex-col gap-2 lg:hidden">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{video.path.join(" › ")}</span>
            {video.isNew ? <Badge variant="peach">{t("new")}</Badge> : null}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {video.title}
          </h1>
          <p className="text-sm text-muted-foreground">{dateLine}</p>
        </div>
        {nextButton ? <div className="flex lg:hidden">{nextButton}</div> : null}

        {/* Da lg in su: posizione, titolo e data a sinistra, pulsanti a destra. */}
        <div className="hidden items-start justify-between gap-6 lg:flex">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {position
                  ? tPlayer("position", {
                      section:
                        position.section.kind === "intro"
                          ? tModule("introLabel")
                          : position.section.title,
                      number: position.number,
                      total: position.total,
                    })
                  : video.path.join(" › ")}
              </span>
              {video.isNew ? <Badge variant="peach">{t("new")}</Badge> : null}
            </div>
            <h1 className="line-clamp-2 text-[30px] leading-tight font-semibold tracking-tight wrap-anywhere text-foreground">
              {video.title}
            </h1>
            <p className="text-sm text-muted-foreground">{dateLine}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3 pt-6">
            <PlayerWideToggle />
            {nextButton}
          </div>
        </div>

        {page.note ? <CoachNote note={page.note} /> : null}
      </PlayerLayout>
    </div>
  );
}

/** Pagina di riproduzione (V-04…V-07). */
export default function ClientVideoPlayerPage({ params }: PageProps<"/app/video/guarda/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlayerView params={params} />
    </Suspense>
  );
}
