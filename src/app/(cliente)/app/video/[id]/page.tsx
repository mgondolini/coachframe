import { Lock, PlaySquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { z } from "zod";

import { EmptyState } from "@/components/empty-state";
import { TopicBadge } from "@/components/topic-badge";
import { PageSkeleton } from "@/components/page-skeleton";
import { askCoachLinks } from "@/features/cliente/videos/ask-coach";
import { AskCoachLink, OpenModuleCard } from "@/features/cliente/videos/module-card";
import { VideoBreadcrumb } from "@/features/cliente/videos/video-breadcrumb";
import { VideoRow } from "@/features/cliente/videos/video-row";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/services/auth.service";
import { getClientModule } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientVideoModule") };
}

/** Valore del filtro nell'indirizzo: /app/video/<modulo>?filtro=da-guardare */
const TO_WATCH = "da-guardare";

async function ModuleView({ params, searchParams }: PageProps<"/app/video/[id]">) {
  const user = await requireUser(["client"]);
  const [{ id }, { filtro }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [page, t] = await Promise.all([getClientModule(id), getTranslations("videos.client")]);
  if (!page) notFound();

  if (page.kind === "locked") {
    const askHref = await askCoachLinks(user);
    return (
      <div className="flex flex-col gap-6">
        <VideoBreadcrumb items={[{ label: page.title }]} />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {page.title}
        </h1>
        {page.topic ? <TopicBadge name={page.topic.name} color={page.topic.color} /> : null}
        <EmptyState
          icon={Lock}
          title={t("notIncluded")}
          description={page.description || undefined}
          action={<AskCoachLink href={askHref(page.title, page.topic?.id ?? null)} />}
        />
      </div>
    );
  }

  const toWatch = filtro === TO_WATCH;
  const unseen = page.videos.filter((video) => !video.seen);
  const shown = toWatch ? unseen : page.videos;
  const filters = [
    {
      id: "all",
      href: `/app/video/${page.id}`,
      label: t("filter.all", { count: page.videos.length }),
      on: !toWatch,
    },
    {
      id: "todo",
      href: `/app/video/${page.id}?filtro=${TO_WATCH}`,
      label: t("filter.toWatch", { count: unseen.length }),
      on: toWatch,
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <VideoBreadcrumb
          items={[
            ...(page.parent
              ? [{ href: `/app/video/${page.parent.id}`, label: page.parent.title }]
              : []),
            { label: page.title },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {page.title}
        </h1>
        {page.topic ? <TopicBadge name={page.topic.name} color={page.topic.color} /> : null}
        {page.description ? (
          <p className="max-w-2xl text-base text-muted-foreground">{page.description}</p>
        ) : null}
      </div>

      {page.children.length ? (
        <section aria-labelledby="sottomoduli" className="flex flex-col gap-3">
          <h2 id="sottomoduli" className="text-lg font-semibold text-foreground">
            {t("submodules")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {page.children.map((child) => (
              <li key={child.id}>
                <OpenModuleCard
                  href={`/app/video/${child.id}`}
                  title={child.title}
                  counts={child}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="video-modulo" className="flex flex-col gap-3">
        <h2 id="video-modulo" className="text-lg font-semibold text-foreground">
          {t("moduleVideos")}
        </h2>
        {page.videos.length === 0 ? (
          <EmptyState
            icon={PlaySquare}
            title={t("moduleEmptyTitle")}
            description={t("moduleEmptyDescription")}
          />
        ) : (
          <>
            <nav aria-label={t("filter.label")}>
              <ul className="flex flex-wrap gap-2">
                {filters.map((filter) => (
                  <li key={filter.id}>
                    <Link
                      href={filter.href}
                      aria-current={filter.on ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
                        filter.on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground bg-card text-foreground hover:bg-muted",
                      )}
                    >
                      {filter.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            {shown.length ? (
              <ul className="flex flex-col gap-1">
                {shown.map((video) => (
                  <li key={video.id}>
                    <VideoRow video={video} showPlace={page.parent ? undefined : "submodule"} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-muted-foreground">{t("allSeen")}</p>
            )}
            <p className="text-sm text-muted-foreground">{t("seenHint")}</p>
          </>
        )}
      </section>
    </div>
  );
}

/** Pagina di un modulo o sottomodulo (V-02, V-03). */
export default function ClientModulePage(props: PageProps<"/app/video/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ModuleView {...props} />
    </Suspense>
  );
}
