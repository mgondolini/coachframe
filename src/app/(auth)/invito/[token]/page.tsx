import { LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { AuthHeading } from "@/features/auth/auth-heading";
import { AcceptInviteForm } from "@/features/invites/accept-invite-form";
import { InvitePasswordForm } from "@/features/invites/invite-password-form";
import { INVALID_INVITE_MESSAGE } from "@/lib/constants";
import { previewInvite } from "@/server/services/invites.service";
import { getAppName } from "@/server/services/settings.service";

export const metadata: Metadata = {
  title: "Attiva il tuo account",
  // Il link è personale: niente indicizzazione e niente referrer verso altri siti.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Link scaduto, usato o annullato (N-03): stesso messaggio in ogni caso. */
function InvalidInvite() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-brand">
        <LinkIcon aria-hidden className="size-7" />
      </span>
      <AuthHeading title="Link non valido" description={INVALID_INVITE_MESSAGE} />
    </div>
  );
}

async function Invite({ params }: Pick<PageProps<"/invito/[token]">, "params">) {
  const { token } = await params;
  const [preview, appName] = await Promise.all([previewInvite(token), getAppName()]);
  if (!preview.valid) return <InvalidInvite />;

  if (preview.kind === "password") {
    return (
      <>
        <AuthHeading
          title="Scegli una nuova password"
          description={`Ciao ${preview.firstName}, la tua coach ti ha mandato questo link per entrare di nuovo in ${appName}. Scegli la password che userai d'ora in poi.`}
        />
        <InvitePasswordForm token={token} email={preview.email} />
      </>
    );
  }

  return (
    <>
      <AuthHeading
        title={`Ti diamo il benvenuto in ${appName}`}
        description="Completa il tuo profilo e scegli email e password: le userai per entrare."
      />
      <AcceptInviteForm
        token={token}
        firstName={preview.firstName}
        lastName={preview.lastName}
        phone={preview.phone}
        email={preview.email}
      />
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invito/[token]">) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="flex flex-col gap-5">
          <span className="sr-only">Caricamento in corso…</span>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <Invite params={params} />
    </Suspense>
  );
}
