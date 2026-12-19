import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { PageSkeleton } from "@/components/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { ClientStatusBadge } from "@/features/clients/client-status-badge";
import { AccountCard } from "@/features/clients/detail/account-card";
import { ClientDetailsCard } from "@/features/clients/detail/client-details-card";
import { ClientHistory } from "@/features/clients/detail/client-history";
import { CoachCard } from "@/features/clients/detail/coach-card";
import { InternalNoteCard } from "@/features/clients/detail/internal-note-card";
import { InviteCard } from "@/features/clients/detail/invite-card";
import { PhaseCard } from "@/features/clients/detail/phase-card";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getClientDetail, listCoachOptions } from "@/server/services/clients.service";
import { getFormatter, getTranslations } from "next-intl/server";
import { enumKey } from "@/i18n/keys";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientDetail") };
}

type Params = PageProps<"/admin/clienti/[id]">["params"];

async function ClientDetailView({ params }: { params: Params }) {
  const user = await requireUser(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client, coaches, t, format] = await Promise.all([
    getClientDetail(id),
    listCoachOptions(),
    getTranslations("clients"),
    getFormatter(),
  ]);
  if (!client) notFound();

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t("detail.breadcrumb")} className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link
              href="/admin/clienti"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("list.title")}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {client.fullName}
          </li>
        </ol>
      </nav>

      <header className="flex flex-wrap items-center gap-4">
        <UserAvatar
          name={client.fullName}
          imageUrl={client.avatarUrl}
          className="size-16 text-xl"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {client.fullName}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <ClientStatusBadge status={client.status} />
            {client.phase ? (
              <Badge variant="aqua">{t(`phase.${enumKey(client.phase)}`)}</Badge>
            ) : null}
            {client.activatedAt ? (
              <span>
                {t("detail.activeSince", {
                  date: format.dateTime(new Date(client.activatedAt), "day"),
                })}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      {/* Il tab "Moduli e avanzamento" arriva con i moduli (fase 2). */}
      <nav aria-label={t("detail.tabs")} className="border-b">
        <ul className="flex gap-2">
          <li>
            <Link
              href={`/admin/clienti/${client.id}`}
              aria-current="page"
              className="inline-flex min-h-11 items-center border-b-2 border-brand px-3 font-medium text-foreground"
            >
              {t("detail.tabDetail")}
            </Link>
          </li>
        </ul>
      </nav>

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
          <CoachCard
            clientId={client.id}
            coach={client.coach}
            canChange={user.role === "admin"}
            options={coaches}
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
