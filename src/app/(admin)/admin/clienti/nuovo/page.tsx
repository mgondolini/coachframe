import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { NewClientForm } from "@/features/clients/new-client-form";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { defaultCoachId, listCoachOptions } from "@/server/services/clients.service";

export const metadata: Metadata = { title: "Invita cliente" };

async function NewClient() {
  const user = await requireUser(STAFF_ROLES);
  const coaches = await listCoachOptions();
  const coachId = defaultCoachId(user, coaches) ?? coaches[0]?.id ?? "";

  return (
    <NewClientForm
      coaches={coaches}
      defaultCoachId={coachId}
      canChooseCoach={user.role === "admin"}
    />
  );
}

export default function NewClientPage() {
  return (
    <>
      <PageHeader
        title="Invita cliente"
        description="Bastano nome e cellulare: il resto lo completa il cliente dal link di invito."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewClient />
      </Suspense>
    </>
  );
}
