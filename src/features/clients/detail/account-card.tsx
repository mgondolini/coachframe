"use client";

import { ClientStatusBadge } from "@/features/clients/client-status-badge";
import type { ClientAccountStatus } from "@/lib/constants";
import { formatDay, formatLastSeen } from "@/lib/dates";
import { setClientAccountAction } from "@/server/actions/clients.actions";

import { ConfirmButton } from "./confirm-button";
import { DetailCard, DetailList } from "./detail-card";
import { useClientAction } from "./use-client-action";

type AccountCardProps = {
  clientId: string;
  firstName: string;
  status: ClientAccountStatus;
  hasAccount: boolean;
  activatedAt: string | null;
  lastSeenAt: string | null;
};

/** "Account" (A-05): stato, attivazione, ultimo accesso, Disattiva e Riattiva (S-07). */
export function AccountCard({
  clientId,
  firstName,
  status,
  hasAccount,
  activatedAt,
  lastSeenAt,
}: AccountCardProps) {
  const { pending, run } = useClientAction();
  const now = new Date();

  return (
    <DetailCard title="Account">
      <DetailList
        items={[
          { label: "Stato account", value: <ClientStatusBadge status={status} /> },
          { label: "Data di attivazione", value: activatedAt ? formatDay(activatedAt) : "—" },
          {
            label: "Ultimo accesso",
            value: lastSeenAt ? formatLastSeen(lastSeenAt, now) : hasAccount ? "Mai" : "—",
          },
        ]}
      />
      {status === "active" ? (
        <div className="flex flex-col items-start gap-2">
          <ConfirmButton
            variant="destructive"
            destructive
            pending={pending}
            title={`Disattivare l'account di ${firstName}?`}
            description="Non potrà più entrare e verrà scollegato da subito. Fase, moduli e avanzamento restano come sono: puoi riattivarlo quando vuoi."
            confirmLabel="Disattiva account"
            onConfirm={(close) =>
              run(
                () => setClientAccountAction({ clientId, disabled: true }),
                "Account disattivato.",
                { onDone: close },
              )
            }
          >
            Disattiva account
          </ConfirmButton>
          <p className="text-sm text-muted-foreground">
            L&apos;accesso viene sospeso. Fase, moduli e avanzamento restano invariati.
          </p>
        </div>
      ) : null}
      {status === "disabled" ? (
        <div className="flex flex-col items-start gap-2">
          <ConfirmButton
            variant="default"
            pending={pending}
            title={`Riattivare l'account di ${firstName}?`}
            description="Potrà di nuovo entrare con la sua email e la sua password."
            confirmLabel="Riattiva account"
            onConfirm={(close) =>
              run(
                () => setClientAccountAction({ clientId, disabled: false }),
                "Account riattivato.",
                { onDone: close },
              )
            }
          >
            Riattiva account
          </ConfirmButton>
          <p className="text-sm text-muted-foreground">
            Finché è disattivato non può entrare né ricevere un nuovo link.
          </p>
        </div>
      ) : null}
      {!hasAccount ? (
        <p className="text-sm text-muted-foreground">
          L&apos;account nasce quando il cliente apre il link di invito e si registra.
        </p>
      ) : null}
    </DetailCard>
  );
}
