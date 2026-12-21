import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { getAppName } from "@/server/services/settings.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("privacy") };
}

/** Sezioni dell'informativa, nell'ordine: titolo e paragrafi in messages (area privacy). */
const SECTIONS = [
  { id: "titolare", paragraphs: ["sections.titolare.p1"] },
  { id: "dati", paragraphs: ["sections.dati.p1", "sections.dati.p2"] },
  {
    id: "finalita",
    paragraphs: ["sections.finalita.p1", "sections.finalita.p2", "sections.finalita.p3"],
  },
  { id: "chi", paragraphs: ["sections.chi.p1", "sections.chi.p2"] },
  { id: "dove", paragraphs: ["sections.dove.p1", "sections.dove.p2"] },
  { id: "durata", paragraphs: ["sections.durata.p1"] },
  { id: "diritti", paragraphs: ["sections.diritti.p1", "sections.diritti.p2"] },
] as const;

async function PrivacyContent() {
  const [t, appName] = await Promise.all([getTranslations("privacy"), getAppName()]);
  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("intro", { appName })}</p>
        <p className="text-sm text-muted-foreground">{t("updated")}</p>
      </header>
      {SECTIONS.map((section) => (
        <section
          key={section.id}
          aria-labelledby={`privacy-${section.id}`}
          className="flex flex-col gap-3"
        >
          <h2 id={`privacy-${section.id}`} className="text-lg font-semibold text-foreground">
            {t(`sections.${section.id}.title`)}
          </h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base text-foreground">
              {t(paragraph, { appName })}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}

/** Informativa privacy (NF-05): pubblica, la apre anche chi non ha ancora un account. */
export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  return (
    <main id="contenuto" className="flex flex-1 justify-center px-4 py-10 sm:py-16">
      <div className="flex w-full max-w-3xl flex-col gap-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 self-start text-base font-medium text-brand underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("back")}
        </Link>
        <Suspense fallback={<PageSkeleton />}>
          <PrivacyContent />
        </Suspense>
      </div>
    </main>
  );
}
