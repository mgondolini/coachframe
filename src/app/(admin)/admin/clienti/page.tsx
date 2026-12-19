import { SearchX, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { ClientFilters } from "@/features/clients/client-filters";
import { ClientsTable } from "@/features/clients/clients-table";
import { JourneyFilter } from "@/features/clients/journey-filter";
import { NewClientDialog } from "@/features/clients/new-client-dialog";
import { parseClientFilters } from "@/lib/clients";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { defaultCoachId, listClients, listCoachOptions } from "@/server/services/clients.service";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clients") };
}

/** Il bottone apre la modale "Invita cliente": servono le coach tra cui scegliere. */
async function InviteAction() {
  const user = await requireUser(STAFF_ROLES);
  const coaches = await listCoachOptions();
  const coachId = defaultCoachId(user, coaches) ?? coaches[0]?.id ?? "";

  return (
    <NewClientDialog
      coaches={coaches}
      defaultCoachId={coachId}
      canChooseCoach={user.role === "admin"}
    />
  );
}

function InviteActionFallback() {
  const t = useTranslations("clients.newClient");
  return (
    <Button disabled>
      <UserPlus aria-hidden data-icon="inline-start" />
      {t("open")}
    </Button>
  );
}

type SearchParams = PageProps<"/admin/clienti">["searchParams"];

async function ClientsList({ searchParams }: { searchParams: SearchParams }) {
  await requireUser(STAFF_ROLES);
  const [params, t] = await Promise.all([searchParams, getTranslations("clients.list")]);
  const filters = parseClientFilters(params);
  const [{ rows, counts, total }, coaches] = await Promise.all([
    listClients(filters),
    listCoachOptions(),
  ]);

  if (total === 0) {
    return <EmptyState icon={Users} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const kept: Record<string, string> = {};
  if (filters.coachId) kept.coach = filters.coachId;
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
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Suspense fallback={<InviteActionFallback />}>
            <InviteAction />
          </Suspense>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <ClientsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
