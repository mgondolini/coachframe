import { UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { ClientsTable } from "@/features/clients/clients-table";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { listClients } from "@/server/services/clients.service";

export const metadata: Metadata = { title: "Clienti" };

function InviteButton() {
  return (
    <Button asChild>
      <Link href="/admin/clienti/nuovo">
        <UserPlus aria-hidden data-icon="inline-start" />
        Invita cliente
      </Link>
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
        description="Crea il primo cliente con nome e cellulare, poi mandagli il link di invito su WhatsApp."
        action={<InviteButton />}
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
        actions={<InviteButton />}
      />
      <Suspense fallback={<PageSkeleton />}>
        <ClientsList />
      </Suspense>
    </>
  );
}
