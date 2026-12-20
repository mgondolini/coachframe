import { SearchX } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Chat che non c'è o di cui non si è membri (S-05): stesso messaggio nei due casi. */
export function ChatNotFound({ basePath }: { basePath: string }) {
  const t = useTranslations("chat.notFound");
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
        <SearchX aria-hidden className="size-7" />
      </span>
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <p className="text-base text-muted-foreground">{t("description")}</p>
      <Button asChild variant="outline" className="min-h-11">
        <Link href={basePath}>{t("back")}</Link>
      </Button>
    </div>
  );
}
