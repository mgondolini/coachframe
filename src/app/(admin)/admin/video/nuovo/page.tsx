import { ArrowLeft, FolderPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { AddVideoForm } from "@/features/videos/add-video-form";
import { STAFF_ROLES } from "@/lib/constants";
import { moduleOptions } from "@/lib/modules";
import { requireUser } from "@/server/services/auth.service";
import { getModuleTree } from "@/server/services/modules.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("addVideo") };
}

async function AddVideo({
  searchParams,
}: {
  searchParams: PageProps<"/admin/video/nuovo">["searchParams"];
}) {
  await requireUser(STAFF_ROLES);
  const [tree, params, t] = await Promise.all([
    getModuleTree(),
    searchParams,
    getTranslations("videos.add"),
  ]);
  const options = moduleOptions(tree);

  if (options.length === 0) {
    return (
      <EmptyState
        icon={FolderPlus}
        title={t("noModulesTitle")}
        description={t("noModulesDescription")}
        action={
          <Button asChild>
            <Link href="/admin/video">{t("back")}</Link>
          </Button>
        }
      />
    );
  }

  const requested = typeof params.modulo === "string" ? params.modulo : undefined;
  const defaultModuleId = options.some((option) => option.id === requested)
    ? (requested as string)
    : (options[0]?.id as string);
  return <AddVideoForm modules={options} defaultModuleId={defaultModuleId} />;
}

export default function AddVideoPage({ searchParams }: PageProps<"/admin/video/nuovo">) {
  const t = useTranslations("videos");
  return (
    <>
      <div className="pb-2">
        <Link
          href="/admin/video"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("add.back")}
        </Link>
      </div>
      <PageHeader title={t("addVideo")} description={t("add.urlHint")} />
      <Suspense fallback={<PageSkeleton />}>
        <AddVideo searchParams={searchParams} />
      </Suspense>
    </>
  );
}
