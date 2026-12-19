import { UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { ClientsTable } from "@/features/clients/clients-table";
import { NewClientDialog } from "@/features/clients/new-client-dialog";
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

async function ClientsList() {
  await requireUser(STAFF_ROLES);
  const clients = await listClients();

  if (clients.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Ancora nessun cliente"
        description="Premi “Invita cliente”: inserisci nome, cognome, cellulare ed email e manda il link su WhatsApp."
      />
    );
  }

  return <ClientsTable clients={clients} />;
}

export default function ClientsPage() {
  return (
    <>
      <PageHeader
        title="Clienti"
        description="Tutte le coach vedono e seguono tutti i clienti."
        actions={
          <Suspense fallback={<InviteActionFallback />}>
            <InviteAction />
          </Suspense>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <ClientsList />
      </Suspense>
    </>
  );
}
