import { UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { InviteCoachDialog } from "@/features/team/invite-coach-dialog";
import { TeamTable } from "@/features/team/team-table";
import { requireUser } from "@/server/services/auth.service";
import { listTeam } from "@/server/services/team.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("team") };
}

/** Solo l'admin vede il pulsante: lo controlla prima di mostrarlo. */
async function InviteAction() {
  await requireUser(["admin"]);
  return <InviteCoachDialog />;
}

function InviteActionFallback() {
  const t = useTranslations("team.invite");
  return (
    <Button disabled>
      <UserPlus aria-hidden data-icon="inline-start" />
      {t("open")}
    </Button>
  );
}

async function TeamList() {
  const user = await requireUser(["admin"]);
  const [{ members, invites, topics }, t] = await Promise.all([
    listTeam(user),
    getTranslations("team"),
  ]);

  // C'è sempre almeno l'admin che guarda: l'elenco non è mai vuoto.
  return (
    <div className="flex flex-col gap-4">
      <TeamTable members={members} invites={invites} topics={topics} />
      <p className="text-sm text-muted-foreground">{t("sharedNote")}</p>
    </div>
  );
}

export default function TeamPage() {
  const t = useTranslations("team");
  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Suspense fallback={<InviteActionFallback />}>
            <InviteAction />
          </Suspense>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <TeamList />
      </Suspense>
    </>
  );
}
