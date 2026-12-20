import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { HomeCoachMessage } from "@/features/chat/home-coach-message";
import { HomeBoard } from "@/features/cliente/home-board";
import { HomeVideos } from "@/features/cliente/videos/home-videos";
import { requireUser } from "@/server/services/auth.service";
import { getHomeCoachMessage } from "@/server/services/chat.service";
import { getAvatarUrl } from "@/server/services/profile.service";
import { getAppName } from "@/server/services/settings.service";
import { getFormatter, getTranslations } from "next-intl/server";
import { getHomePosts } from "@/server/services/posts.service";
import { getClientHomeVideos } from "@/server/services/videos.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("home") };
}

async function Welcome() {
  const user = await requireUser(["client"]);
  const [appName, avatarUrl, coachMessage, videos, posts, t, format] = await Promise.all([
    getAppName(),
    getAvatarUrl(user),
    getHomeCoachMessage(user),
    getClientHomeVideos(),
    getHomePosts(user),
    getTranslations("home.client"),
    getFormatter(),
  ]);
  const greeting = user.firstName ? t("greeting", { name: user.firstName }) : t("greetingNoName");

  const today = format.dateTime(new Date(), "weekday");
  const hasVideos = !!videos.continueWatching || videos.newVideos.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-start gap-5 pb-2 sm:flex-row sm:items-center">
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
          <p className="text-base text-muted-foreground">
            {hasVideos ? t("today", { date: today }) : t("welcome", { appName })}
          </p>
        </div>
      </header>
      <HomeCoachMessage initial={coachMessage} />
      <HomeVideos {...videos} />
      <HomeBoard posts={posts} />
    </div>
  );
}

export default function ClienteHomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Welcome />
    </Suspense>
  );
}
