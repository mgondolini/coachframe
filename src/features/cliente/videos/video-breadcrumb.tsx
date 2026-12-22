import Link from "next/link";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

type BreadcrumbItem = {
  href?: string;
  label: string;
  /** Solo sotto lg (es. il sottomodulo nella pagina di riproduzione, che su desktop è già scritto
   * sotto il player). */
  mobileOnly?: boolean;
};

/** Percorso Video › Modulo › Sottomodulo: l'ultimo elemento è la pagina corrente. */
export function VideoBreadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const t = useTranslations("videos.client");
  const all: BreadcrumbItem[] = [{ href: "/app/video", label: t("title") }, ...items];
  return (
    <nav aria-label={t("breadcrumb")} className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        {all.map((item, index) => (
          <li
            key={`${index}-${item.label}`}
            className={cn("flex items-center gap-1", item.mobileOnly && "lg:hidden")}
          >
            {index > 0 ? <span aria-hidden>›</span> : null}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
