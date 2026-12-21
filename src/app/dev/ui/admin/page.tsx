import { Plus, Users } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { AdminShell } from "@/features/admin/admin-shell";

import { DEMO_ADMIN_NAV } from "../demo-nav";

export const metadata = { title: "Layout admin" };

export default function DevAdminLayoutPage() {
  return (
    <AdminShell items={DEMO_ADMIN_NAV}>
      <PageHeader
        title="Clienti"
        description="Esempio di pagina admin con intestazione e stato vuoto."
        actions={
          <Button>
            <Plus aria-hidden /> Invita un cliente
          </Button>
        }
      />
      <EmptyState
        icon={Users}
        title="Nessun cliente ancora"
        description="Quando inviti il primo cliente, lo trovi qui con la sua fase e chi è coach di riferimento."
        action={
          <Button asChild variant="outline">
            <Link href="/dev/ui">Torna al catalogo</Link>
          </Button>
        }
      />
    </AdminShell>
  );
}
