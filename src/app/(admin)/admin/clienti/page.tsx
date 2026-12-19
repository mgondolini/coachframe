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

export const metadata: Metadata = { title: "Clienti" };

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
  return (
    <Button disabled>
      <UserPlus aria-hidden data-icon="inline-start" />
      Invita cliente
    </Button>
  );
}

type SearchParams = PageProps<"/admin/clienti">["searchParams"];

async function ClientsList({ searchParams }: { searchParams: SearchParams }) {
  await requireUser(STAFF_ROLES);
  const params = await searchParams;
  const filters = parseClientFilters(params);
  const [{ rows, counts, total }, coaches] = await Promise.all([
    listClients(filters),
    listCoachOptions(),
  ]);

  if (total === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Ancora nessun cliente"
        description="Premi “Invita cliente”: inserisci nome, cognome, cellulare ed email e manda il link su WhatsApp."
      />
    );
  }

  const kept: Record<string, string> = {};
  if (filters.coachId) kept.coach = filters.coachId;
  if (filters.query) kept.q = filters.query;

  return (
    <div className="flex flex-col gap-5">
      <JourneyFilter current={filters.journey} counts={counts} params={kept} />
      <ClientFilters coaches={coaches} />
      <p className="sr-only" role="status">
        {rows.length === 1 ? "1 cliente" : `${rows.length} clienti`}
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nessun cliente trovato"
          description="Nessun cliente corrisponde ai filtri scelti."
          action={
            <Button variant="outline" asChild>
              <Link href="/admin/clienti">Azzera i filtri</Link>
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
  return (
    <>
      <PageHeader
        title="Clienti"
        description="Chi è iscritto, chi lo segue e a che punto è del percorso."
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
