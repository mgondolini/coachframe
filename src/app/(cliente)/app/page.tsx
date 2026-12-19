import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/server/services/auth.service";
import { getAppName } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Home" };

async function Welcome() {
  const [user, appName] = await Promise.all([requireUser(["client"]), getAppName()]);
  const greeting = user.firstName ? `Ciao, ${user.firstName}!` : "Ciao!";
  return (
    <PageHeader
      title={greeting}
      description={`Ti diamo il benvenuto in ${appName}. Qui seguirai il tuo percorso con la tua coach.`}
    />
  );
}

export default function ClienteHomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Welcome />
    </Suspense>
  );
}
