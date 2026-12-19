import Link from "next/link";
import { useTranslations } from "next-intl";

type BrandProps = {
  href: string;
};

/** Nome dell'app in alto nei layout: riporta alla home dell'area. */
export function Brand({ href }: BrandProps) {
  const t = useTranslations("common");
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-xl font-semibold tracking-tight text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span aria-hidden className="size-3 rounded-full bg-primary" />
      {t("appName")}
    </Link>
  );
}
