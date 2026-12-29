import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { getBranding } from "@/server/services/settings.service";

import { InstallGuide } from "./install-guide";

/** Pagina "Installa l'app", uguale per clienti e staff. */
export async function InstallPage({ notificationsHref }: { notificationsHref: string }) {
  const [t, { appName, logoUrl }] = await Promise.all([getTranslations("install"), getBranding()]);
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <InstallGuide appName={appName} logoUrl={logoUrl} notificationsHref={notificationsHref} />
    </>
  );
}
