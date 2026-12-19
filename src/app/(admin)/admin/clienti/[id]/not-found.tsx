import { UserX } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

/** Cliente inesistente o indirizzo sbagliato. */
export default function ClientNotFound() {
  const t = useTranslations("clients.notFound");
  return (
    <EmptyState
      icon={UserX}
      title={t("title")}
      description={t("description")}
      action={
        <Button variant="outline" asChild>
          <Link href="/admin/clienti">{t("back")}</Link>
        </Button>
      }
    />
  );
}
