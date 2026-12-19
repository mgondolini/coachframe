import { SearchX } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

/** Modulo o video inesistente, in bozza o non visibile: nessun dettaglio in più (V-07). */
export default function ClientVideoNotFound() {
  const t = useTranslations("videos.client.notFound");
  return (
    <EmptyState
      icon={SearchX}
      title={t("title")}
      description={t("description")}
      action={
        <Button variant="outline" asChild>
          <Link href="/app/video">{t("back")}</Link>
        </Button>
      }
    />
  );
}
