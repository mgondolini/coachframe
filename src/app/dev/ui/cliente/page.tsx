import { BookOpen } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ClienteShell } from "@/features/cliente/cliente-shell";

import { DEMO_CLIENTE_NAV } from "../demo-nav";

export const metadata = { title: "Layout cliente" };

export default function DevClienteLayoutPage() {
  return (
    <ClienteShell items={DEMO_CLIENTE_NAV}>
      <PageHeader
        title="Ciao!"
        description="Esempio di pagina cliente. Stringi la finestra sotto 1024 px per vedere la barra in basso."
      />
      <EmptyState
        icon={BookOpen}
        title="Il tuo percorso sta per iniziare"
        description="La tua coach sta preparando i primi moduli. Ti avvisiamo appena sono pronti."
        action={
          <Button asChild variant="outline">
            <Link href="/dev/ui">Torna al catalogo</Link>
          </Button>
        }
      />
    </ClienteShell>
  );
}
