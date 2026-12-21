import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/page-header";
import { getAppName } from "@/server/services/settings.service";

import { InstallGuide } from "./install-guide";

/** Pagina "Installa l'app", uguale per clienti e staff. */
export async function InstallPage() {
  const [t, appName] = await Promise.all([getTranslations("install"), getAppName()]);
  return (
    <>
      <PageHeader title={t("title", { appName })} description={t("description")} />
      <InstallGuide appName={appName} />
    </>
  );
}
