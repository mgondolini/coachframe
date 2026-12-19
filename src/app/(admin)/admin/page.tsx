import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";

export const metadata: Metadata = { title: "Home" };

async function AdminHome() {
  const user = await requireUser(STAFF_ROLES);
  const greeting = user.firstName ? `Ciao, ${user.firstName}` : "Ciao";

  return (
    <>
      <PageHeader title={greeting} description="Questa è l'area di lavoro dello studio." />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Il tuo account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-base">
            <dt className="text-muted-foreground">Nome</dt>
            <dd className="text-foreground">
              {`${user.firstName} ${user.lastName}`.trim() || "Non indicato"}
            </dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all text-foreground">{user.email}</dd>
            <dt className="text-muted-foreground">Ruolo</dt>
            <dd className="text-foreground">{ROLE_LABELS[user.role]}</dd>
          </dl>
        </CardContent>
      </Card>
    </>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminHome />
    </Suspense>
  );
}
