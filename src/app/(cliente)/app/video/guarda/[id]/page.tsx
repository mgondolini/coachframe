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
import { CoachNote } from "@/features/cliente/videos/coach-note";
import { VideoBreadcrumb } from "@/features/cliente/videos/video-breadcrumb";
import { VideoListItem } from "@/features/cliente/videos/video-list-item";
import { YouTubePlayer } from "@/features/cliente/videos/youtube-player";
import { requireUser } from "@/server/services/auth.service";
import { getClientVideo } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientVideoPlayer") };
}

async function PlayerView({ params }: Pick<PageProps<"/app/video/guarda/[id]">, "params">) {
  await requireUser(["client"]);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [page, t, format] = await Promise.all([
    getClientVideo(id),
    getTranslations("videos.client"),
    getFormatter(),
  ]);
  // Video inesistente, in bozza o di un modulo bloccato: la stessa pagina (V-07).
  if (!page) notFound();
  const { video } = page;
  const seenInList = page.list.filter((item) => item.seen).length;
  const minutes = video.durationSeconds
    ? Math.max(1, Math.round(video.durationSeconds / 60))
    : null;

  return (
    <div className="flex flex-col gap-6">
      <VideoBreadcrumb
        items={[
          { href: `/app/video/${page.root.id}`, label: page.root.title },
          ...(page.submodule
            ? [
                {
                  href: `/app/video/${page.root.id}#${page.submodule.anchor}`,
                  label: page.submodule.title,
                },
              ]
            : []),
          { label: video.title },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:gap-8">
        <div className="flex flex-col gap-5">
          <YouTubePlayer
            videoId={video.id}
            youtubeId={video.youtubeId}
            title={video.title}
            startAt={page.resumeFrom}
          />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{video.path.join(" › ")}</span>
              {video.isNew ? <Badge variant="peach">{t("new")}</Badge> : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {video.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("addedOn", { date: format.dateTime(new Date(video.publishedAt), "day") })}
              {minutes ? ` · ${t("minutes", { count: minutes })}` : null}
            </p>
          </div>
          {page.next ? (
            <Button asChild className="min-h-11 self-start">
              <Link href={`/app/video/guarda/${page.next.id}`}>
                {t("next")}
                <span className="sr-only">: {page.next.title}</span>
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          ) : null}
          {page.note ? <CoachNote note={page.note} /> : null}
        </div>

        <section aria-labelledby="in-questo-modulo" className="flex flex-col gap-3">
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
      </div>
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
