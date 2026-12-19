import { SendInviteButton } from "@/features/clients/send-invite-button";
import { formatDateTime, formatDay } from "@/lib/dates";

import { DetailCard, DetailList } from "./detail-card";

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
  const items = [
    { label: "Ultimo invio", value: invite.lastSentAt ? formatDateTime(invite.lastSentAt) : "Mai" },
    { label: "Link usato il", value: invite.usedAt ? formatDay(invite.usedAt) : "—" },
  ];
  if (invite.expiresAt) {
    items.splice(1, 0, {
      label: invite.expired ? "Scaduto il" : "Valido fino al",
      value: formatDay(invite.expiresAt),
    });
  }

  return (
    <DetailCard title="Invito su WhatsApp">
      <DetailList items={items} />
      {invite.canSend ? (
        <div className="flex flex-col items-start gap-2">
          <SendInviteButton
            clientId={clientId}
            clientName={clientName}
            label={
              hasAccount || invite.lastSentAt
                ? "Invia nuovo link su WhatsApp"
                : "Invia invito su WhatsApp"
            }
          />
          <p className="text-sm text-muted-foreground">
            {hasAccount
              ? "Per chi ha dimenticato la password e non riceve l'email: con il link sceglie una nuova password. Il nuovo link annulla il precedente."
              : "Il link vale 14 giorni e si usa una volta sola. Un nuovo link annulla il precedente."}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          L&apos;account è disattivato: riattivalo per mandare un nuovo link.
        </p>
      )}
    </DetailCard>
  );
}
