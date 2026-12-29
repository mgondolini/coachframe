import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { InstallPage } from "@/features/pwa/install-page";
import { requireUser } from "@/server/services/auth.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("install") };
}

async function Content() {
  await requireUser(["client"]);
  return <InstallPage notificationsHref="/app/profilo#sezione-notifiche" />;
}

export default function ClienteInstallPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
