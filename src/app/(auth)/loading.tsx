import { Skeleton } from "@/components/ui/skeleton";
import { useTranslations } from "next-intl";

/** Mostrato mentre una pagina di accesso si carica. */
export default function Loading() {
  const t = useTranslations("common");
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
