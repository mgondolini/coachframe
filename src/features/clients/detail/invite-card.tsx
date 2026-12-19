import { SendInviteButton } from "@/features/clients/send-invite-button";

import { DetailCard, DetailList } from "./detail-card";
import { useFormatter, useTranslations } from "next-intl";
import { INVITE_VALIDITY_DAYS } from "@/lib/constants";

type InviteCardProps = {
  clientId: string;
  clientName: string;
  hasAccount: boolean;
  invite: {
    lastSentAt: string | null;
    expiresAt: string | null;
    expired: boolean;
    usedAt: string | null;
    canSend: boolean;
  };
};

/** "Invito su WhatsApp" (A-05, N-01, N-02): ultimo invio, utilizzo, nuovo link. */
export function InviteCard({ clientId, clientName, hasAccount, invite }: InviteCardProps) {
  const t = useTranslations("clients.invite");
  const format = useFormatter();
  const items = [
    {
      label: t("lastSent"),
      value: invite.lastSentAt
        ? format.dateTime(new Date(invite.lastSentAt), "dateTime")
        : t("never"),
    },
    {
      label: t("usedAt"),
      value: invite.usedAt ? format.dateTime(new Date(invite.usedAt), "day") : "—",
    },
  ];
  if (invite.expiresAt) {
    items.splice(1, 0, {
      label: invite.expired ? t("expiredAt") : t("validUntil"),
      value: format.dateTime(new Date(invite.expiresAt), "day"),
    });
  }

  return (
    <DetailCard title={t("title")}>
      <DetailList items={items} />
      {invite.canSend ? (
        <div className="flex flex-col items-start gap-2">
          <SendInviteButton
            clientId={clientId}
            clientName={clientName}
            label={hasAccount || invite.lastSentAt ? t("resend") : t("send")}
          />
          <p className="text-sm text-muted-foreground">
            {hasAccount ? t("passwordHint") : t("activationHint", { days: INVITE_VALIDITY_DAYS })}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("disabled")}</p>
      )}
    </DetailCard>
  );
}
