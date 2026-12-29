import { SearchX, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { AddClientDialog } from "@/features/clients/add-client-dialog";
import { ClientFilters } from "@/features/clients/client-filters";
import { ClientsTable } from "@/features/clients/clients-table";
import { JourneyFilter } from "@/features/clients/journey-filter";
import { StaffBanners } from "@/features/pwa/client-banners";
import { MY_CLIENTS_PARAM, parseClientFilters } from "@/lib/clients";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { listClients, listCoachOptions } from "@/server/services/clients.service";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clients") };
}

type SearchParams = PageProps<"/admin/clienti">["searchParams"];

async function ClientsList({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(STAFF_ROLES);
  const [params, t] = await Promise.all([searchParams, getTranslations("clients.list")]);
  const filters = parseClientFilters(params);
  // "I miei clienti": quelli in cui chi è collegato è coach di riferimento per almeno un tema.
  const coachId = filters.mine ? user.id : filters.coachId;
  const [{ rows, counts, total }, coaches] = await Promise.all([
    listClients({ ...filters, coachId }),
    listCoachOptions(),
  ]);

  if (total === 0) {
    return <EmptyState icon={Users} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const kept: Record<string, string> = {};
  if (filters.mine) kept.coach = MY_CLIENTS_PARAM;
  else if (filters.coachId) kept.coach = filters.coachId;
  if (filters.query) kept.q = filters.query;

  return (
    <div className="flex flex-col gap-5">
      <JourneyFilter current={filters.journey} counts={counts} params={kept} />
      <ClientFilters coaches={coaches} />
      <p className="sr-only" role="status">
        {t("count", { count: rows.length })}
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t("noResultsTitle")}
          description={t("noResultsDescription")}
          action={
            <Button variant="outline" asChild>
              <Link href="/admin/clienti">{t("resetFilters")}</Link>
            </Button>
          }
        />
      ) : (
        <ClientsTable clients={rows} />
      )}
    </div>
  );
}

export default function ClientsPage({ searchParams }: PageProps<"/admin/clienti">) {
  const t = useTranslations("clients.list");
  return (
    <>
      <Suspense fallback={null}>
        <StaffBanners />
      </Suspense>
      <PageHeader title={t("title")} description={t("description")} actions={<AddClientDialog />} />
      <Suspense fallback={<PageSkeleton />}>
        <ClientsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
