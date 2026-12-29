import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { BoardContent } from "@/features/board/board-content";
import { ClientBanners } from "@/features/pwa/client-banners";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("board") };
}

/** Bacheca (B-01…B-07), prima pagina del cliente: ?tema= filtra per tema. */
export default function BoardPage({ searchParams }: PageProps<"/app/bacheca">) {
  const t = useTranslations("board");
  return (
    <>
      <Suspense fallback={null}>
        <ClientBanners />
      </Suspense>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <BoardContent roles={["client"]} basePath="/app/bacheca" searchParams={searchParams} />
      </Suspense>
    </>
  );
}
