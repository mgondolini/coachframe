import { useTranslations } from "next-intl";

/** Primo elemento raggiungibile con Tab: salta il menu e porta al contenuto. */
export function SkipLink() {
  const t = useTranslations("nav");
  return (
    <a
      href="#contenuto"
      className="sr-only rounded-lg bg-brand px-4 py-3 font-medium text-brand-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      {t("skipToContent")}
    </a>
  );
}
