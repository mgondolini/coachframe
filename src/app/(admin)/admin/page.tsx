import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("home") };
}

async function AdminHome() {
  const user = await requireUser(STAFF_ROLES);
  const [t, tRoles] = await Promise.all([
    getTranslations("home.admin"),
    getTranslations("team.roles"),
  ]);
  const greeting = user.firstName ? t("greeting", { name: user.firstName }) : t("greetingNoName");

  return (
    <>
      <PageHeader title={greeting} description={t("description")} />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>{t("account")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-base">
            <dt className="text-muted-foreground">{t("name")}</dt>
            <dd className="text-foreground">
              {`${user.firstName} ${user.lastName}`.trim() || t("notSet")}
            </dd>
            <dt className="text-muted-foreground">{t("email")}</dt>
            <dd className="break-all text-foreground">{user.email}</dd>
            <dt className="text-muted-foreground">{t("role")}</dt>
            <dd className="text-foreground">{tRoles(user.role)}</dd>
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
