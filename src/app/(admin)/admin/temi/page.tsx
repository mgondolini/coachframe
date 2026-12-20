import { Tags } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { TopicForm } from "@/features/topics/topic-form";
import { TopicsTable } from "@/features/topics/topics-table";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { listAdminTopics } from "@/server/services/topics.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("topics") };
}

async function TopicsList() {
  await requireUser(STAFF_ROLES);
  const [topics, t] = await Promise.all([listAdminTopics(), getTranslations("topics")]);
  const archived = topics.filter((topic) => topic.archived).length;

  return (
    <section
      aria-labelledby="temi-elenco"
      className="flex min-w-0 flex-col gap-3 rounded-[20px] border bg-card p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="temi-elenco" className="text-lg font-semibold">
          {t("table.heading")}
        </h2>
        <span className="text-sm text-muted-foreground">
          {t("table.summary", { active: topics.length - archived, archived })}
        </span>
      </div>
      {topics.length === 0 ? (
        <EmptyState icon={Tags} title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TopicsTable topics={topics} />
      )}
      <p className="text-sm text-muted-foreground">{t("table.footnote")}</p>
    </section>
  );
}

function NewTopic() {
  const t = useTranslations("topics.form");
  return (
    <section
      aria-labelledby="temi-nuovo"
      className="flex flex-col gap-4 rounded-[20px] border bg-card p-5"
    >
      <h2 id="temi-nuovo" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <TopicForm />
    </section>
  );
}

export default function TopicsPage() {
  const t = useTranslations("topics");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Suspense fallback={<PageSkeleton />}>
          <TopicsList />
        </Suspense>
        <NewTopic />
      </div>
    </>
  );
}
