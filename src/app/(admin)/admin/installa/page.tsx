import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { InstallPage } from "@/features/pwa/install-page";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("install") };
}

async function Content() {
  await requireUser(STAFF_ROLES);
  return <InstallPage notificationsHref="/admin/profilo#sezione-notifiche" />;
}

export default function AdminInstallPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
