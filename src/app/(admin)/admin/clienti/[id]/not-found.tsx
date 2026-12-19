import { UserX } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

/** Cliente inesistente o indirizzo sbagliato. */
export default function ClientNotFound() {
  return (
    <EmptyState
      icon={UserX}
      title="Cliente non trovato"
      description="Il cliente che cerchi non c'è, oppure l'indirizzo non è corretto."
      action={
        <Button variant="outline" asChild>
          <Link href="/admin/clienti">Torna ai clienti</Link>
        </Button>
      }
    />
  );
}
