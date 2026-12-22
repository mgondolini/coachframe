import { Lock, PlaySquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { z } from "zod";

import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/page-skeleton";
import { TopicBadge } from "@/components/topic-badge";
import { ModuleSection } from "@/components/video/module-section";
import { ModuleSummary } from "@/components/video/module-summary";
import { VideoRow } from "@/components/video/video-row";
import { askCoachLinks } from "@/features/cliente/videos/ask-coach";
import { AskCoachLink } from "@/features/cliente/videos/module-card";
import { VideoBreadcrumb } from "@/features/cliente/videos/video-breadcrumb";
import {
  type ModuleSection as Section,
  type SectionVideo,
  sectionsToWatch,
} from "@/lib/client-videos";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/services/auth.service";
import { getClientModulePage } from "@/server/services/modules.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientVideoModule") };
}

/** Valore del filtro nell'indirizzo: /app/video/<modulo>?filtro=da-guardare */
const TO_WATCH = "da-guardare";

function VideoList({ videos, nextId }: { videos: SectionVideo[]; nextId: string | null }) {
  return (
    <ul className="flex flex-col gap-1">
      {videos.map((video) => (
        <li key={video.id}>
          <VideoRow video={video} upNext={video.id === nextId} />
        </li>
      ))}
    </ul>
  );
}

async function ModuleView({ params, searchParams }: PageProps<"/app/video/[id]">) {
  const user = await requireUser(["client"]);
  const [{ id }, { filtro }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [page, t, tClient] = await Promise.all([
    getClientModulePage(id),
    getTranslations("videos.client.module"),
    getTranslations("videos.client"),
  ]);
  if (!page) notFound();
  // Un sottomodulo non ha più una pagina sua: è una sezione della pagina del modulo.
  if (page.kind === "submodule") redirect(`/app/video/${page.rootId}#${page.anchor}`);

  const header = (
    <div className="flex flex-col gap-2">
      <VideoBreadcrumb items={[{ label: page.title }]} />
      <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {page.title}
      </h1>
      {page.topic ? <TopicBadge name={page.topic.name} color={page.topic.color} /> : null}
      {page.kind === "open" && page.description ? (
        <p className="max-w-2xl text-base text-muted-foreground">{page.description}</p>
      ) : null}
    </div>
  );

  if (page.kind === "locked") {
    const askHref = await askCoachLinks(user);
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState
          icon={Lock}
          title={tClient("notIncluded")}
          description={page.description || undefined}
          action={<AskCoachLink href={askHref(page.title, page.topic?.id ?? null)} />}
        />
      </div>
    );
  }

  if (page.counts.videos === 0) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState icon={PlaySquare} title={t("emptyTitle")} description={t("emptyDescription")} />
      </div>
    );
  }

  const toWatch = filtro === TO_WATCH;
  const shown = toWatch ? sectionsToWatch(page.sections) : page.sections;
  const nextId = page.next?.id ?? null;
  const unseen = page.counts.videos - page.counts.seen;
  const filters = [
    {
      id: "all",
      href: `/app/video/${page.id}`,
      label: t("filter.all", { count: page.counts.videos }),
      on: !toWatch,
    },
    {
      id: "todo",
      href: `/app/video/${page.id}?filtro=${TO_WATCH}`,
      label: t("filter.toWatch", { count: unseen }),
      on: toWatch,
    },
  ];
  // Solo video diretti: elenco semplice, senza fisarmonica.
  const plain = page.sections.length === 1 && page.sections[0]?.kind === "intro";
  const sectionLabel = (section: Section) =>
    section.kind === "intro" ? t("introLabel") : t("submoduleLabel", { index: section.index ?? 0 });
  const sectionTitle = (section: Section) =>
    section.kind === "intro" ? t("introTitle") : section.title;
  const sectionMeta = (section: Section) =>
    section.seen === section.videos
      ? t("sectionDone", { total: section.videos })
      : t("sectionProgress", { total: section.videos, seen: section.seen });

  return (
    <div className="flex flex-col gap-6">
      {header}
      <ModuleSummary title={page.title} counts={page.counts} next={page.next} />

      <section aria-labelledby="contenuti" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="contenuti" className="text-lg font-semibold text-foreground">
            {t("contents")}
          </h2>
          <nav aria-label={t("filter.label")}>
            <ul className="flex flex-wrap gap-2">
              {filters.map((filter) => (
                <li key={filter.id}>
                  <Link
                    href={filter.href}
                    aria-current={filter.on ? "page" : undefined}
                    scroll={false}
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
        </div>

        {shown.length === 0 ? (
          <p className="rounded-3xl border bg-card p-4 text-base text-muted-foreground">
            {t("allSeen")}
          </p>
        ) : plain ? (
          <div className="rounded-3xl border bg-card p-2">
            <VideoList videos={shown[0]?.items ?? []} nextId={nextId} />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {shown.map((section) => (
              <ModuleSection
                key={section.moduleId}
                anchor={section.anchor}
                storageKey={`modulo:${page.id}:${section.moduleId}`}
                label={sectionLabel(section)}
                title={sectionTitle(section)}
                meta={sectionMeta(section)}
                newText={
                  section.newVideos > 0 ? tClient("newCount", { count: section.newVideos }) : null
                }
                defaultOpen={section.seen < section.videos}
              >
                <VideoList videos={section.items} nextId={nextId} />
              </ModuleSection>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Pagina di un modulo: riepilogo, da dove riprendere e i video divisi in sezioni (V-02, V-03). */
export default function ClientModulePage(props: PageProps<"/app/video/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ModuleView {...props} />
    </Suspense>
  );
}
