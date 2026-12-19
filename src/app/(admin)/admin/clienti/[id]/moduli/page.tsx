import { PlaySquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { z } from "zod";

import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { ClientHeader } from "@/features/clients/detail/client-header";
import { ClientModules } from "@/features/clients/modules/client-modules";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getClientDetail } from "@/server/services/clients.service";
import { getClientModules } from "@/server/services/modules.service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("clientModules") };
}

type Params = PageProps<"/admin/clienti/[id]/moduli">["params"];

async function ClientModulesView({ params }: { params: Params }) {
  await requireUser(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client, overview, t] = await Promise.all([
    getClientDetail(id),
    getClientModules(id),
    getTranslations("clients.modules"),
  ]);
  if (!client) notFound();

  return (
    <div className="flex flex-col gap-6">
      <ClientHeader client={client} tab="modules" />
      {overview.modules.length === 0 ? (
        <EmptyState
          icon={PlaySquare}
          title={t("empty.title")}
          description={t("empty.description")}
          action={
            <Button variant="outline" asChild>
              <Link href="/admin/video">{t("empty.action")}</Link>
            </Button>
          }
        />
      ) : (
        <ClientModules clientId={client.id} overview={overview} />
      )}
    </div>
  );
}

/** Tab "Moduli e avanzamento" della scheda cliente (A-06). */
export default function ClientModulesPage({ params }: PageProps<"/admin/clienti/[id]/moduli">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientModulesView params={params} />
    </Suspense>
  );
}
