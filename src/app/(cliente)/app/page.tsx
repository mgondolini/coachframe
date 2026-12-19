import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { requireUser } from "@/server/services/auth.service";
import { getAvatarUrl } from "@/server/services/profile.service";
import { getAppName } from "@/server/services/settings.service";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("home") };
}

async function Welcome() {
  const user = await requireUser(["client"]);
  const [appName, avatarUrl, t] = await Promise.all([
    getAppName(),
    getAvatarUrl(user),
    getTranslations("home.client"),
  ]);
  const greeting = user.firstName ? t("greeting", { name: user.firstName }) : t("greetingNoName");

  return (
    <header className="flex flex-col items-start gap-5 pb-6 sm:flex-row sm:items-center">
      <UserAvatar
        name={`${user.firstName} ${user.lastName}`}
        imageUrl={avatarUrl}
        fallback={user.email}
        className="size-20 text-2xl"
      />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {greeting}
        </h1>
        <p className="text-base text-muted-foreground">{t("welcome", { appName })}</p>
      </div>
    </header>
  );
}

export default function ClienteHomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Welcome />
    </Suspense>
  );
}
