import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { PageSkeleton } from "@/components/page-skeleton";
import { AccountCard } from "@/features/clients/detail/account-card";
import { ClientDetailsCard } from "@/features/clients/detail/client-details-card";
import { ClientHeader } from "@/features/clients/detail/client-header";
import { ClientHistory } from "@/features/clients/detail/client-history";
import { InternalNoteCard } from "@/features/clients/detail/internal-note-card";
import { InviteCard } from "@/features/clients/detail/invite-card";
import { PhaseCard } from "@/features/clients/detail/phase-card";
import { ReferenceCoachesCard } from "@/features/clients/detail/reference-coaches-card";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getClientDetail, listCoachOptions } from "@/server/services/clients.service";
import { listTopics, topicCoachIds } from "@/server/services/coaches.service";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientDetail") };
}

type Params = PageProps<"/admin/clienti/[id]">["params"];

async function ClientDetailView({ params }: { params: Params }) {
  const user = await requireUser(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client, coaches, topics, topicCoaches] = await Promise.all([
    getClientDetail(id),
    listCoachOptions(),
    listTopics(),
    topicCoachIds(),
  ]);
  if (!client) notFound();

  return (
    <div className="flex flex-col gap-6">
      <ClientHeader client={client} tab="detail" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          <ClientDetailsCard
            clientId={client.id}
            firstName={client.firstName}
            lastName={client.lastName}
            phone={client.phone}
            email={client.email}
            hasAccount={client.hasAccount}
            birthDate={client.birthDate}
          />
          <ClientHistory items={client.history} />
          <InternalNoteCard clientId={client.id} note={client.note} />
        </div>
        <div className="flex flex-col gap-6">
          <ReferenceCoachesCard
            clientId={client.id}
            coaches={client.coaches}
            canChange={user.role === "admin"}
            options={coaches}
            topics={topics}
            topicCoaches={topicCoaches}
          />
          <AccountCard
            clientId={client.id}
            firstName={client.firstName}
            status={client.status}
            hasAccount={client.hasAccount}
            activatedAt={client.activatedAt}
            lastSeenAt={client.lastSeenAt}
          />
          <InviteCard
            clientId={client.id}
            clientName={client.fullName}
            hasAccount={client.hasAccount}
            invite={client.invite}
          />
          <PhaseCard
            clientId={client.id}
            firstName={client.firstName}
            phase={client.phase}
            phaseSince={client.phaseSince}
            nextPhases={client.nextPhases}
          />
        </div>
      </div>
    </div>
  );
}

export default function ClientDetailPage({ params }: PageProps<"/admin/clienti/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientDetailView params={params} />
    </Suspense>
  );
}
