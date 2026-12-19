"use client";

import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/components/use-server-action";
import { useErrorText } from "@/i18n/use-error-text";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { resendStaffInviteAction, revokeStaffInviteAction } from "@/server/actions/team.actions";

/** Invito aperto di una coach: "Invia nuovo link" su WhatsApp e "Annulla invito". */
export function StaffInviteActions({ inviteId, name }: { inviteId: string; name: string }) {
  const t = useTranslations("team.table");
  const errorText = useErrorText();
  const router = useRouter();
  const [sending, startTransition] = useTransition();
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const { pending, run } = useServerAction();

  function resend() {
    setFallbackUrl(null);
    const whatsApp = prepareWhatsAppWindow();
    startTransition(async () => {
      const result = await resendStaffInviteAction(inviteId);
      if (!result.ok) {
        whatsApp.close();
        toast.error(errorText(result.error));
        return;
      }
      if (!whatsApp.open(result.data.whatsAppUrl)) setFallbackUrl(result.data.whatsAppUrl);
      toast.success(t("resent", { name }));
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" disabled={sending || pending} onClick={resend}>
          <MessageCircle aria-hidden data-icon="inline-start" />
          {sending ? t("preparing") : t("resend")}
        </Button>
        <ConfirmButton
          size="sm"
          pending={pending}
          title={t("revokeConfirmTitle", { name })}
          description={t("revokeConfirmDescription")}
          confirmLabel={t("revoke")}
          destructive
          onConfirm={(close) =>
            run(() => revokeStaffInviteAction(inviteId), t("revoked"), { onDone: close })
          }
        >
          {t("revoke")}
        </ConfirmButton>
      </div>
      {fallbackUrl ? (
        <a
          href={fallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline underline-offset-4"
        >
          {t("popupBlocked")}
        </a>
      ) : null}
    </div>
  );
}
