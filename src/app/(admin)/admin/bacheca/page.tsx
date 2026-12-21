import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { BoardContent } from "@/features/board/board-content";
import { STAFF_ROLES } from "@/lib/constants";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("board") };
}

/** Bacheca (B-01…B-07): ?tema= filtra per tema. */
export default function BoardPage({ searchParams }: PageProps<"/admin/bacheca">) {
  const t = useTranslations("board");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <BoardContent roles={STAFF_ROLES} basePath="/admin/bacheca" searchParams={searchParams} />
      </Suspense>
    </>
  );
}
