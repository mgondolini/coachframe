import { LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { AuthHeading } from "@/features/auth/auth-heading";
import { AcceptInviteForm } from "@/features/invites/accept-invite-form";
import { InvitePasswordForm } from "@/features/invites/invite-password-form";
import { previewInvite } from "@/server/services/invites.service";
import { getAppName } from "@/server/services/settings.service";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: t("invite"),
    // Il link è personale: niente indicizzazione e niente referrer verso altri siti.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** Link scaduto, usato o annullato (N-03): stesso messaggio in ogni caso. */
function InvalidInvite() {
  const t = useTranslations("invite");
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
        <LinkIcon aria-hidden className="size-7" />
      </span>
      <AuthHeading title={t("invalidTitle")} description={t("errors.invalidLink")} />
    </div>
  );
}

async function Invite({ params }: Pick<PageProps<"/invito/[token]">, "params">) {
  const { token } = await params;
  const [preview, appName, t] = await Promise.all([
    previewInvite(token),
    getAppName(),
    getTranslations("invite"),
  ]);
  if (!preview.valid) return <InvalidInvite />;

  if (preview.kind === "password") {
    return (
      <>
        <AuthHeading
          title={t("password.title")}
          description={t("password.description", { name: preview.firstName, appName })}
        />
        <InvitePasswordForm token={token} email={preview.email} />
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title={t("activation.title", { appName })}
        description={
          preview.audience === "staff"
            ? t("activation.staffDescription")
            : t("activation.description")
        }
      />
      <AcceptInviteForm
        token={token}
        audience={preview.audience}
        firstName={preview.firstName}
        lastName={preview.lastName}
        phone={preview.phone}
        email={preview.email}
      />
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invito/[token]">) {
  const t = useTranslations("common");
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="flex flex-col gap-5">
          <span className="sr-only">{t("loading")}</span>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <Invite params={params} />
    </Suspense>
  );
}
