import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { ProfileContent } from "@/features/profile/profile-content";
import { requireUser } from "@/server/services/auth.service";
import {
  getNotificationPreferences,
  getPushPublicKey,
} from "@/server/services/notifications.service";
import { getProfileView } from "@/server/services/profile.service";
import { getAppName } from "@/server/services/settings.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("profile") };
}

async function Profile({ searchParams }: Pick<PageProps<"/app/profilo">, "searchParams">) {
  const user = await requireUser(["client"]);
  const [profile, { email }, appName, notificationPreferences] = await Promise.all([
    getProfileView(user),
    searchParams,
    getAppName(),
    getNotificationPreferences(),
  ]);
  return (
    <ProfileContent
      profile={profile}
      emailConfirmed={email === "confermata"}
      staff={false}
      pushPublicKey={getPushPublicKey()}
      installHref="/app/installa"
      appName={appName}
      notificationPreferences={notificationPreferences}
    />
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/app/profilo">) {
  const t = useTranslations("profile");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <Profile searchParams={searchParams} />
      </Suspense>
    </>
  );
}
