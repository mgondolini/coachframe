import Link from "next/link";
import { useTranslations } from "next-intl";

/** Percorso Video › Modulo › Sottomodulo: l'ultimo elemento è la pagina corrente. */
export function VideoBreadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  const t = useTranslations("videos.client");
  const all = [{ href: "/app/video", label: t("title") }, ...items];
  return (
    <nav aria-label={t("breadcrumb")} className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        {all.map((item, index) => (
          <li key={`${index}-${item.label}`} className="flex items-center gap-1">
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
