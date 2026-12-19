"use client";

import { ClientStatusBadge } from "@/features/clients/client-status-badge";
import type { ClientAccountStatus } from "@/lib/constants";
import { relativeDay } from "@/lib/dates";
import { setClientAccountAction } from "@/server/actions/clients.actions";

import { ConfirmButton } from "@/components/confirm-button";
import { DetailCard, DetailList } from "./detail-card";
import { useServerAction } from "@/components/use-server-action";
import { useFormatter, useTranslations } from "next-intl";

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
  const t = useTranslations("clients.account");
  const format = useFormatter();
  const { pending, run } = useServerAction();
  const now = new Date();

  function lastSeen(value: string): string {
    const date = new Date(value);
    return t(`lastSeen.${relativeDay(date, now)}`, {
      time: format.dateTime(date, "time"),
      date: format.dateTime(date, "dateTime"),
    });
  }

  return (
    <DetailCard title={t("title")}>
      <DetailList
        items={[
          { label: t("status"), value: <ClientStatusBadge status={status} /> },
          {
            label: t("activatedAt"),
            value: activatedAt ? format.dateTime(new Date(activatedAt), "day") : "—",
          },
          {
            label: t("lastSeenLabel"),
            value: lastSeenAt ? lastSeen(lastSeenAt) : hasAccount ? t("never") : "—",
          },
        ]}
      />
      {status === "active" ? (
        <div className="flex flex-col items-start gap-2">
          <ConfirmButton
            variant="destructive"
            destructive
            pending={pending}
            title={t("disable.confirmTitle", { name: firstName })}
            description={t("disable.confirmDescription")}
            confirmLabel={t("disable.action")}
            onConfirm={(close) =>
              run(() => setClientAccountAction({ clientId, disabled: true }), t("disable.done"), {
                onDone: close,
              })
            }
          >
            {t("disable.action")}
          </ConfirmButton>
          <p className="text-sm text-muted-foreground">{t("disable.hint")}</p>
        </div>
      ) : null}
      {status === "disabled" ? (
        <div className="flex flex-col items-start gap-2">
          <ConfirmButton
            variant="default"
            pending={pending}
            title={t("enable.confirmTitle", { name: firstName })}
            description={t("enable.confirmDescription")}
            confirmLabel={t("enable.action")}
            onConfirm={(close) =>
              run(() => setClientAccountAction({ clientId, disabled: false }), t("enable.done"), {
                onDone: close,
              })
            }
          >
            {t("enable.action")}
          </ConfirmButton>
          <p className="text-sm text-muted-foreground">{t("enable.hint")}</p>
        </div>
      ) : null}
      {!hasAccount ? <p className="text-sm text-muted-foreground">{t("noAccount")}</p> : null}
    </DetailCard>
  );
}
