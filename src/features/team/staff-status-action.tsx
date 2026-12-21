"use client";

import { useFormatter, useTranslations } from "next-intl";

import { ConfirmButton } from "@/components/confirm-button";
import { useServerAction } from "@/components/use-server-action";
import type { AccountStatus } from "@/lib/constants";
import { deleteStaffMemberAction, setStaffStatusAction } from "@/server/actions/team.actions";
import type { ReferenceClient } from "@/server/services/coaches.service";

type StaffStatusActionProps = {
  userId: string;
  name: string;
  status: AccountStatus;
  /** Clienti e temi di cui è coach di riferimento: da riassegnare prima (ST-06). */
  referenceClients: ReferenceClient[];
  /** Solo le persone con ruolo Coach si possono eliminare. */
  canDelete: boolean;
};

/**
 * "Disattiva", "Riattiva" ed "Elimina" (A-13, S-07). Una coach con clienti di riferimento
 * non si disattiva né si elimina (ST-06): i pulsanti restano spenti e dicono perché.
 */
export function StaffStatusAction({
  userId,
  name,
  status,
  referenceClients,
  canDelete,
}: StaffStatusActionProps) {
  const t = useTranslations("team.table");
  const format = useFormatter();
  const { pending, run } = useServerAction();
  const noteId = `stato-${userId}`;
  const blocked = referenceClients.length > 0;

  const deleteButton = canDelete ? (
    <ConfirmButton
      size="sm"
      pending={pending}
      disabled={blocked}
      describedBy={blocked ? noteId : undefined}
      destructive
      title={t("deleteConfirmTitle", { name })}
      description={t("deleteConfirmDescription")}
      confirmLabel={t("delete")}
      onConfirm={(close) =>
        run(() => deleteStaffMemberAction(userId), t("deleted"), { onDone: close })
      }
    >
      {t("delete")}
    </ConfirmButton>
  ) : null;

  if (status === "disabled") {
    return (
      <div className="flex flex-wrap justify-end gap-2">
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
        {deleteButton}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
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
        {deleteButton}
      </div>
      {blocked ? (
        <p id={noteId} className="max-w-64 text-right text-sm text-muted-foreground">
          {t("disableBlocked", {
            clients: format.list(
              referenceClients.map((client) =>
                t("referenceClient", {
                  name: client.clientName,
                  topics: format.list(client.topics),
                }),
              ),
            ),
          })}
        </p>
      ) : null}
    </div>
  );
}
