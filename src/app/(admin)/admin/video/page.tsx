import { Folder, FolderPlus, Pencil, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AddVideoButton } from "@/features/videos/add-video-button";
import { DeleteModuleButton } from "@/features/videos/delete-module-button";
import { ModuleDialog } from "@/features/videos/module-dialog";
import { ModuleTree } from "@/features/videos/module-tree";
import { VideosTable } from "@/features/videos/videos-table";
import { STAFF_ROLES } from "@/lib/constants";
import {
  canDeleteModule,
  findModule,
  type ModuleNode,
  type ModuleOption,
  moduleOptions,
  totalVideos,
} from "@/lib/modules";
import { requireUser } from "@/server/services/auth.service";
import { TopicBadge } from "@/components/topic-badge";
import type { ModuleDialogTopic } from "@/features/videos/module-dialog";
import { getModuleTopicChoices, getModuleTree } from "@/server/services/modules.service";
import { listModuleVideos } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("videos") };
}

/** Etichette dell'intestazione del modulo: più grandi del Badge di base, a capo se lunghe. */
const PILL = "h-auto px-3 py-1 text-sm whitespace-normal";

type SearchParams = PageProps<"/admin/video">["searchParams"];

async function selectedModuleId(searchParams: SearchParams): Promise<string | undefined> {
  const value = (await searchParams).modulo;
  return typeof value === "string" ? value : undefined;
}

/** Pulsante "Nuovo modulo": un elemento Button, così la modale lo usa come trigger. */
function newModuleButton(label: string) {
  return (
    <Button variant="outline">
      <FolderPlus aria-hidden data-icon="inline-start" />
      {label}
    </Button>
  );
}

function NewModuleFallback() {
  const t = useTranslations("videos");
  return newModuleButton(t("newModule"));
}

async function HeaderActions({ searchParams }: { searchParams: SearchParams }) {
  await requireUser(STAFF_ROLES);
  const [tree, moduleId, topics, t] = await Promise.all([
    getModuleTree(),
    selectedModuleId(searchParams),
    getModuleTopicChoices(),
    getTranslations("videos"),
  ]);
  const selected = findModule(tree, moduleId)?.module.id ?? tree[0]?.id;
  return (
    <>
      <ModuleDialog
        mode="create"
        parent={null}
        topics={topics}
        trigger={newModuleButton(t("newModule"))}
      />
      {selected ? (
        <AddVideoButton modules={moduleOptions(tree)} defaultModuleId={selected} />
      ) : null}
    </>
  );
}

async function VideosContent({ searchParams }: { searchParams: SearchParams }) {
  await requireUser(STAFF_ROLES);
  const [tree, moduleId, topics, t] = await Promise.all([
    getModuleTree(),
    selectedModuleId(searchParams),
    getModuleTopicChoices(),
    getTranslations("videos"),
  ]);

  if (tree.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          <ModuleDialog
            mode="create"
            parent={null}
            topics={topics}
            trigger={newModuleButton(t("newModule"))}
          />
        }
      />
    );
  }

  const found = findModule(tree, moduleId) ?? { module: tree[0] as ModuleNode, parent: null };
  const videoTotal = tree.reduce((sum, root) => sum + totalVideos(root), 0);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <section aria-labelledby="moduli-titolo" className="rounded-[28px] border bg-card p-4">
        <div className="flex items-baseline justify-between gap-2 px-1 pb-3">
          <h2 id="moduli-titolo" className="text-lg font-semibold">
            {t("tree.heading")}
          </h2>
          <span className="text-sm text-muted-foreground">
            {t("tree.summary", { modules: tree.length, videos: videoTotal })}
          </span>
        </div>
        <ModuleTree tree={tree} selectedId={found.module.id} />
        <p className="px-1 pt-4 text-sm text-muted-foreground">{t("tree.hint")}</p>
      </section>
      <Suspense key={found.module.id} fallback={<PageSkeleton />}>
        <ModulePanel
          module={found.module}
          parent={found.parent}
          modules={moduleOptions(tree)}
          topics={topics}
        />
      </Suspense>
    </div>
  );
}

async function ModulePanel({
  module,
  parent,
  modules,
  topics,
}: {
  module: ModuleNode | ModuleNode["children"][number];
  parent: ModuleNode | null;
  modules: ModuleOption[];
  topics: ModuleDialogTopic[];
}) {
  const [videos, t] = await Promise.all([listModuleVideos(module.id), getTranslations("videos")]);
  const visibility = parent
    ? t("module.visibleParent", { parent: parent.title })
    : module.alwaysIncluded
      ? t("module.visibleAll")
      : t("module.visibleUnlocked");
  // Un sottomodulo prende il tema del modulo principale.
  const topic = (parent ? parent.topic : module.topic) ?? null;

  return (
    <section
      aria-labelledby="modulo-titolo"
      className="flex flex-col overflow-hidden rounded-[28px] border bg-card"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-wisteria text-brand"
          >
            <Folder className="size-7" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            {parent ? (
              <p className="text-sm text-muted-foreground">
                <Link
                  href={`/admin/video?modulo=${parent.id}`}
                  className="underline underline-offset-4"
                >
                  {parent.title}
                </Link>
                {" › "}
              </p>
            ) : null}
            <h2 id="modulo-titolo" className="text-2xl font-semibold">
              {module.title}
            </h2>
            <p className="text-base text-muted-foreground">
              {module.description || t("module.noDescription")}
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Badge variant="secondary" className={PILL}>
                {t("module.videoCount", { count: videos.length })}
              </Badge>
              <Badge variant="outline" className={`${PILL} bg-muted`}>
                {visibility}
              </Badge>
              {topic ? (
                <TopicBadge
                  name={parent ? t("module.inheritedTopic", { name: topic.name }) : topic.name}
                  color={topic.color}
                  className={PILL}
                />
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ModuleDialog
            mode="edit"
            module={{
              id: module.id,
              title: module.title,
              description: module.description,
              alwaysIncluded: module.alwaysIncluded,
              isSubmodule: parent !== null,
              topic: module.topic ?? null,
            }}
            topics={topics}
            trigger={
              <Button variant="outline">
                <Pencil aria-hidden data-icon="inline-start" />
                {t("module.edit")}
              </Button>
            }
          />
          {parent ? null : (
            <ModuleDialog
              mode="create"
              parent={{ id: module.id, title: module.title }}
              topics={topics}
              trigger={
                <Button variant="outline">
                  <FolderPlus aria-hidden data-icon="inline-start" />
                  {t("module.newSubmodule")}
                </Button>
              }
            />
          )}
          <DeleteModuleButton
            moduleId={module.id}
            title={module.title}
            canDelete={canDeleteModule(module)}
          />
        </div>
      </div>

      {videos.length === 0 ? (
        <div className="border-t p-5">
          <EmptyState
            icon={Video}
            title={t("table.emptyTitle")}
            description={t("table.emptyDescription")}
            action={<AddVideoButton modules={modules} defaultModuleId={module.id} />}
          />
        </div>
      ) : (
        <>
          <VideosTable
            moduleId={module.id}
            moduleTitle={module.title}
            videos={videos}
            modules={modules}
          />
          <p className="border-t px-5 py-4 text-sm text-muted-foreground">{t("table.footnote")}</p>
        </>
      )}
    </section>
  );
}

export default function VideosPage({ searchParams }: PageProps<"/admin/video">) {
  const t = useTranslations("videos");
  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Suspense fallback={<NewModuleFallback />}>
            <HeaderActions searchParams={searchParams} />
          </Suspense>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <VideosContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
