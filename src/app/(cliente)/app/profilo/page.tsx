import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { FormAlert } from "@/components/form-alert";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { AvatarForm } from "@/features/profile/avatar-form";
import { EmailForm } from "@/features/profile/email-form";
import { NamesForm } from "@/features/profile/names-form";
import { PasswordForm } from "@/features/profile/password-form";
import { ProfileSection } from "@/features/profile/profile-section";
import { formatPhone } from "@/lib/phone";
import { logoutAction } from "@/server/actions/auth.actions";
import { requireUser } from "@/server/services/auth.service";
import { getProfileView } from "@/server/services/profile.service";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("profile") };
}

async function Profile({ searchParams }: Pick<PageProps<"/app/profilo">, "searchParams">) {
  const user = await requireUser(["client"]);
  const [profile, { email: emailParam }, t] = await Promise.all([
    getProfileView(user),
    searchParams,
    getTranslations("profile"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      {emailParam === "confermata" ? (
        <FormAlert tone="success">{t("emailConfirmed", { email: profile.email })}</FormAlert>
      ) : null}
      <ProfileSection id="sezione-foto" title={t("sections.photo")}>
        <AvatarForm currentUrl={profile.avatarUrl} />
      </ProfileSection>
      <ProfileSection id="sezione-dati" title={t("sections.details")}>
        <NamesForm firstName={profile.firstName} lastName={profile.lastName} />
        {profile.phone ? (
          <p className="text-base text-muted-foreground">
            {t.rich("phone", {
              phone: formatPhone(profile.phone),
              value: (chunks) => <span className="text-foreground">{chunks}</span>,
            })}
          </p>
        ) : null}
      </ProfileSection>
      <ProfileSection
        id="sezione-email"
        title={t("sections.email")}
        description={t("sections.emailDescription")}
      >
        <EmailForm currentEmail={profile.email} />
      </ProfileSection>
      <ProfileSection id="sezione-password" title={t("sections.password")}>
        <PasswordForm />
      </ProfileSection>
      <form action={logoutAction}>
        <Button type="submit" variant="outline">
          <LogOut aria-hidden data-icon="inline-start" />
          {t("logout")}
        </Button>
      </form>
    </div>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/app/profilo">) {
  const t = useTranslations("profile");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<PageSkeleton />}>
        <Profile searchParams={searchParams} />
      </Suspense>
    </>
  );
}
