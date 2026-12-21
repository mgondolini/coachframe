import Link from "next/link";
import { useTranslations } from "next-intl";

/** Pagine di accesso: una colonna centrata su sfondo chiaro, con il link all'informativa. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations("privacy");
  return (
    <main
      id="contenuto"
      className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 sm:py-16"
    >
      <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-10">
        {children}
      </div>
      <Link
        href="/privacy"
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        {t("link")}
      </Link>
    </main>
  );
}
