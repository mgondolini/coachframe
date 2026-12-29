import { useTranslations } from "next-intl";

import { FormAlert } from "@/components/form-alert";
import { PushSettings } from "@/features/pwa/push-settings";
import { formatPhone } from "@/lib/phone";
import type { NotificationPreferences } from "@/server/services/notifications.service";
import type { ProfileView } from "@/server/services/profile.service";

import { AvatarForm } from "./avatar-form";
import { EmailForm } from "./email-form";
import { LogoutButton } from "./logout-button";
import { NamesForm } from "./names-form";
import { PasswordForm } from "./password-form";
import { PhoneForm } from "./phone-form";
import { ProfileSection } from "./profile-section";

type ProfileContentProps = {
  profile: ProfileView;
  emailConfirmed: boolean;
  /** Lo staff modifica il proprio cellulare; il cliente lo vede e basta. */
  staff: boolean;
  /** Chiave pubblica per le notifiche push; null se non sono configurate. */
  pushPublicKey: string | null;
  /** Pagina "Installa l'app" dell'area. */
  installHref: string;
  appName: string;
  /** Interruttori delle push (Profilo › Notifiche). */
  notificationPreferences: NotificationPreferences;
};

/** Sezioni del Profilo (P-01), uguali per clienti e staff. */
export function ProfileContent({
  profile,
  emailConfirmed,
  staff,
  pushPublicKey,
  installHref,
  appName,
  notificationPreferences,
}: ProfileContentProps) {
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
      <ProfileSection
        id="sezione-notifiche"
        title={t("sections.notifications")}
        description={t("sections.notificationsDescription")}
      >
        <PushSettings
          publicKey={pushPublicKey}
          installHref={installHref}
          appName={appName}
          preferences={notificationPreferences}
        />
      </ProfileSection>
      <LogoutButton />
    </div>
  );
}
