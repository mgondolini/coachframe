import { PlaySquare, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { askCoachLinks } from "@/features/cliente/videos/ask-coach";
import { FeaturedVideoCard } from "@/features/cliente/videos/featured-video";
import { LockedModuleCard, OpenModuleCard } from "@/features/cliente/videos/module-card";
import { VideoListItem } from "@/features/cliente/videos/video-list-item";
import { VideoSearch } from "@/features/cliente/videos/video-search";
import { requireUser } from "@/server/services/auth.service";
import { featuredVideo } from "@/lib/client-videos";
import { getClientLibrary, searchClientVideos } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientVideos") };
}

async function Library({ searchParams }: Pick<PageProps<"/app/video">, "searchParams">) {
  const user = await requireUser(["client"]);
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const [library, askHref, t] = await Promise.all([
    getClientLibrary(),
    askCoachLinks(user),
    getTranslations("videos.client"),
  ]);
  const results = query ? await searchClientVideos(query) : [];
  const open = library.modules.filter((module) => module.open);
  const featured = featuredVideo(library, library.views);

  return (
    <div className="flex flex-col gap-8">
      <VideoSearch query={query} />

      {query ? (
        <section aria-labelledby="risultati" className="flex flex-col gap-3">
          <h2 id="risultati" className="text-lg font-semibold text-foreground">
            {t("search.results", { count: results.length, query })}
          </h2>
          {results.length ? (
            <ul className="flex flex-col gap-1">
              {results.map((video) => (
                <li key={video.id}>
                  <VideoListItem video={video} showPlace="path" />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={SearchX}
              title={t("search.emptyTitle")}
              description={t("search.emptyDescription")}
            />
          )}
          <Link
            href="/app/video"
            className="inline-flex min-h-11 items-center self-start font-medium text-brand underline-offset-4 hover:underline"
          >
            {t("search.clear")}
          </Link>
        </section>
      ) : null}

      {!query && featured ? <FeaturedVideoCard featured={featured} /> : null}

      <section aria-labelledby="moduli" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="moduli" className="text-lg font-semibold text-foreground">
            {t("modules")}
          </h2>
          {library.modules.length ? (
            <span className="text-sm text-muted-foreground">
              {t("modulesSummary", { open: open.length, total: library.modules.length })}
            </span>
          ) : null}
        </div>
        {library.modules.length === 0 ? (
          <EmptyState
            icon={PlaySquare}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 wide:grid-cols-3">
            {library.modules.map((module) => (
              <li key={module.id}>
                {module.open ? (
                  <OpenModuleCard
                    href={`/app/video/${module.id}`}
                    title={module.title}
                    submodules={module.children.length}
                    counts={module}
                    topic={module.topic}
                  />
                ) : (
                  <LockedModuleCard
                    title={module.title}
                    topic={module.topic}
                    askHref={askHref(module.title, module.topic?.id ?? null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Video del cliente (V-01, V-03, V-08). */
export default function ClientVideosPage({ searchParams }: PageProps<"/app/video">) {
  const t = useTranslations("videos.client");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </>
  );
}
