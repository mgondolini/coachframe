"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { ConfirmButton } from "@/components/confirm-button";
import { useServerAction } from "@/components/use-server-action";
import { deleteModuleAction } from "@/server/actions/modules.actions";

/** "Elimina modulo": spento, con la spiegazione, finché il modulo non è vuoto (A-09). */
export function DeleteModuleButton({
  moduleId,
  title,
  canDelete,
}: {
  moduleId: string;
  title: string;
  canDelete: boolean;
}) {
  const t = useTranslations("videos.module");
  const router = useRouter();
  const { pending, run } = useServerAction();
  const noteId = `elimina-${moduleId}`;

  return (
    <div className="flex flex-col items-start gap-1">
      <ConfirmButton
        pending={pending}
        disabled={!canDelete}
        describedBy={canDelete ? undefined : noteId}
        destructive
        title={t("deleteConfirmTitle", { title })}
        description={t("deleteConfirmDescription")}
        confirmLabel={t("delete")}
        onConfirm={(close) =>
          run(() => deleteModuleAction(moduleId), t("deleted"), {
            onDone: () => {
              close();
              router.push("/admin/video");
            },
          })
        }
      >
        {t("delete")}
      </ConfirmButton>
      {canDelete ? null : (
        <p id={noteId} className="text-sm text-muted-foreground">
          {t("deleteBlocked")}
        </p>
      )}
    </div>
  );
}
