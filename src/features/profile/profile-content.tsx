import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { formatPhone } from "@/lib/phone";
import { logoutAction } from "@/server/actions/auth.actions";
import type { ProfileView } from "@/server/services/profile.service";

import { AvatarForm } from "./avatar-form";
import { EmailForm } from "./email-form";
import { NamesForm } from "./names-form";
import { PasswordForm } from "./password-form";
import { PhoneForm } from "./phone-form";
import { ProfileSection } from "./profile-section";

type ProfileContentProps = {
  profile: ProfileView;
  emailConfirmed: boolean;
  /** Lo staff modifica il proprio cellulare; il cliente lo vede e basta. */
  staff: boolean;
};

/** Sezioni del Profilo (P-01), uguali per clienti e staff. */
export function ProfileContent({ profile, emailConfirmed, staff }: ProfileContentProps) {
  const t = useTranslations("profile");
  return (
    <div className="flex flex-col gap-6">
      {emailConfirmed ? (
        <FormAlert tone="success">{t("emailConfirmed", { email: profile.email })}</FormAlert>
      ) : null}
      <ProfileSection id="sezione-foto" title={t("sections.photo")}>
        <AvatarForm currentUrl={profile.avatarUrl} />
      </ProfileSection>
      <ProfileSection id="sezione-dati" title={t("sections.details")}>
        <NamesForm firstName={profile.firstName} lastName={profile.lastName} />
        {!staff && profile.phone ? (
          <p className="text-base text-muted-foreground">
            {t.rich("phone", {
              phone: formatPhone(profile.phone),
              value: (chunks) => <span className="text-foreground">{chunks}</span>,
            })}
          </p>
        ) : null}
      </ProfileSection>
      {staff ? (
        <ProfileSection
          id="sezione-cellulare"
          title={t("sections.phone")}
          description={t("sections.phoneDescription")}
        >
          <PhoneForm phone={profile.phone} />
        </ProfileSection>
      ) : null}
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
