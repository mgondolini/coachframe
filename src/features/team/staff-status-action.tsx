"use client";

import { useTranslations } from "next-intl";

import { ConfirmButton } from "@/components/confirm-button";
import { useServerAction } from "@/components/use-server-action";
import type { AccountStatus } from "@/lib/constants";
import { setStaffStatusAction } from "@/server/actions/team.actions";

type StaffStatusActionProps = {
  userId: string;
  name: string;
  status: AccountStatus;
  clientsCount: number;
};

/**
 * "Disattiva" e "Riattiva" (A-13, S-07). Una coach con clienti di riferimento non si
 * disattiva (ST-06): il pulsante resta spento e dice perché.
 */
export function StaffStatusAction({ userId, name, status, clientsCount }: StaffStatusActionProps) {
  const t = useTranslations("team.table");
  const { pending, run } = useServerAction();
  const noteId = `stato-${userId}`;

  if (status === "disabled") {
    return (
      <ConfirmButton
        size="sm"
        pending={pending}
        variant="default"
        title={t("enableConfirmTitle", { name })}
        description={t("enableConfirmDescription")}
        confirmLabel={t("enable")}
        onConfirm={(close) =>
          run(() => setStaffStatusAction({ userId, disabled: false }), t("enabled"), {
            onDone: close,
          })
        }
      >
        {t("enable")}
      </ConfirmButton>
    );
  }

  const blocked = clientsCount > 0;
  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmButton
        size="sm"
        pending={pending}
        disabled={blocked}
        describedBy={blocked ? noteId : undefined}
        destructive
        title={t("disableConfirmTitle", { name })}
        description={t("disableConfirmDescription")}
        confirmLabel={t("disable")}
        onConfirm={(close) =>
          run(() => setStaffStatusAction({ userId, disabled: true }), t("disabled"), {
            onDone: close,
          })
        }
      >
        {t("disable")}
      </ConfirmButton>
      {blocked ? (
        <p id={noteId} className="max-w-48 text-right text-sm text-muted-foreground">
          {t("disableBlocked", { count: clientsCount })}
        </p>
      ) : null}
    </div>
  );
}
