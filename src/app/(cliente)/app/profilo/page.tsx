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

export const metadata: Metadata = { title: "Profilo" };

async function Profile({ searchParams }: Pick<PageProps<"/app/profilo">, "searchParams">) {
  const user = await requireUser(["client"]);
  const [profile, { email: emailParam }] = await Promise.all([getProfileView(user), searchParams]);

  return (
    <div className="flex flex-col gap-6">
      {emailParam === "confermata" ? (
        <FormAlert tone="success">Email confermata: da ora entri con {profile.email}.</FormAlert>
      ) : null}
      <ProfileSection id="sezione-foto" title="Foto">
        <AvatarForm currentUrl={profile.avatarUrl} />
      </ProfileSection>
      <ProfileSection id="sezione-dati" title="Dati personali">
        <NamesForm firstName={profile.firstName} lastName={profile.lastName} />
        {profile.phone ? (
          <p className="text-base text-muted-foreground">
            Cellulare: <span className="text-foreground">{formatPhone(profile.phone)}</span>. Per
            cambiarlo scrivi alla tua coach.
          </p>
        ) : null}
      </ProfileSection>
      <ProfileSection
        id="sezione-email"
        title="Email"
        description="La nuova email vale dopo che l'hai confermata dal link che ti mandiamo."
      >
        <EmailForm currentEmail={profile.email} />
      </ProfileSection>
      <ProfileSection id="sezione-password" title="Password">
        <PasswordForm />
      </ProfileSection>
      <form action={logoutAction}>
        <Button type="submit" variant="outline">
          <LogOut aria-hidden data-icon="inline-start" />
          Esci dall&apos;account
        </Button>
      </form>
    </div>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/app/profilo">) {
  return (
    <>
      <PageHeader title="Profilo" description="Foto, dati personali, email e password." />
      <Suspense fallback={<PageSkeleton />}>
        <Profile searchParams={searchParams} />
      </Suspense>
    </>
  );
}
