import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { SettingsForm } from "@/features/settings/settings-form";
import { requireUser } from "@/server/services/auth.service";
import { getBranding } from "@/server/services/settings.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("settings") };
}

async function Settings() {
  await requireUser(["admin"]);
  const { appName, logoUrl } = await getBranding();
  // Le impostazioni ci sono sempre (una sola riga): nessuno stato vuoto.
  return <SettingsForm appName={appName} logoUrl={logoUrl} />;
}

export default function SettingsPage() {
  const t = useTranslations("settings");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}
