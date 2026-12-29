"use client";

import { CircleCheckBig, Pause, Play } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { type ClientPhase } from "@/lib/constants";
import { setClientPhaseAction } from "@/server/actions/clients.actions";

import { ConfirmButton } from "@/components/confirm-button";
import { DetailCard } from "./detail-card";
import { useServerAction } from "@/components/use-server-action";
import { useFormatter, useTranslations } from "next-intl";
import { enumKey } from "@/i18n/keys";

type PhaseCardProps = {
  clientId: string;
  firstName: string;
  phase: ClientPhase | null;
  phaseSince: string | null;
  nextPhases: ClientPhase[];
};

const PHASE_VARIANTS = {
  in_progress: "success",
  paused: "secondary",
  completed: "outline",
} as const satisfies Record<ClientPhase, string>;

/** "Fase del percorso" (A-05): Metti in pausa, Riprendi, Concludi percorso. */
export function PhaseCard({ clientId, firstName, phase, phaseSince, nextPhases }: PhaseCardProps) {
  const t = useTranslations("clients.phaseCard");
  const tPhase = useTranslations("clients.phase");
  const format = useFormatter();
  const { pending, run } = useServerAction();

  function change(to: ClientPhase, close: () => void) {
    run(
      () => setClientPhaseAction({ clientId, phase: to }),
      t("changed", { phase: tPhase(enumKey(to)) }),
      { onDone: close },
    );
  }

  if (!phase) {
    return (
      <DetailCard title={t("title")}>
        <p className="text-base text-muted-foreground">{t("notStarted", { name: firstName })}</p>
      </DetailCard>
    );
  }

  return (
    <DetailCard
      title={t("title")}
      aside={<Badge variant={PHASE_VARIANTS[phase]}>{tPhase(enumKey(phase))}</Badge>}
    >
      {phaseSince ? (
        <p className="text-base text-foreground">
          {t("since", {
            phase: tPhase(enumKey(phase)),
            date: format.dateTime(new Date(phaseSince), "day"),
          })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {nextPhases.includes("paused") ? (
          <ConfirmButton
            pending={pending}
            title={t("pause.confirmTitle", { name: firstName })}
            description={t("pause.confirmDescription")}
            confirmLabel={t("pause.action")}
            onConfirm={(close) => change("paused", close)}
          >
            <Pause aria-hidden data-icon="inline-start" />
            {t("pause.action")}
          </ConfirmButton>
        ) : null}
        {nextPhases.includes("in_progress") ? (
          <ConfirmButton
            variant="default"
            pending={pending}
            title={t("resume.confirmTitle", { name: firstName })}
            description={t("resume.confirmDescription")}
            confirmLabel={t("resume.action")}
            onConfirm={(close) => change("in_progress", close)}
          >
            <Play aria-hidden data-icon="inline-start" />
            {t("resume.action")}
          </ConfirmButton>
        ) : null}
        {nextPhases.includes("completed") ? (
          <ConfirmButton
            pending={pending}
            title={t("complete.confirmTitle", { name: firstName })}
            description={t("complete.confirmDescription")}
            confirmLabel={t("complete.action")}
            onConfirm={(close) => change("completed", close)}
          >
            <CircleCheckBig aria-hidden data-icon="inline-start" />
            {t("complete.action")}
          </ConfirmButton>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{t("historyHint")}</p>
    </DetailCard>
  );
}
