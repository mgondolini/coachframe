import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { PostPageContent } from "@/features/board/post-page-content";
import { STAFF_ROLES } from "@/lib/constants";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("boardPost") };
}

/** Un post della bacheca con tutti i commenti (B-04); ?commento= ne evidenzia uno. */
export default function BoardPostPage({
  params,
  searchParams,
}: PageProps<"/admin/bacheca/post/[id]">) {
  const t = useTranslations("board");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <PostPageContent
          roles={STAFF_ROLES}
          basePath="/admin/bacheca"
          params={params}
          searchParams={searchParams}
        />
      </Suspense>
    </>
  );
}
