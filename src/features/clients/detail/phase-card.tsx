"use client";

import { CircleCheckBig, Pause, Play } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CLIENT_PHASE_LABELS, type ClientPhase } from "@/lib/constants";
import { formatDay } from "@/lib/dates";
import { setClientPhaseAction } from "@/server/actions/clients.actions";

import { ConfirmButton } from "./confirm-button";
import { DetailCard } from "./detail-card";
import { useClientAction } from "./use-client-action";

type PhaseCardProps = {
  clientId: string;
  firstName: string;
  phase: ClientPhase | null;
  phaseSince: string | null;
  nextPhases: ClientPhase[];
};

const PHASE_VARIANTS = {
  in_progress: "aqua",
  paused: "secondary",
  completed: "outline",
} as const satisfies Record<ClientPhase, string>;

/** "Fase del percorso" (A-05): Metti in pausa, Riprendi, Concludi percorso. */
export function PhaseCard({ clientId, firstName, phase, phaseSince, nextPhases }: PhaseCardProps) {
  const { pending, run } = useClientAction();

  function change(to: ClientPhase, close: () => void) {
    run(
      () => setClientPhaseAction({ clientId, phase: to }),
      `Fase aggiornata: ${CLIENT_PHASE_LABELS[to]}.`,
      { onDone: close },
    );
  }

  if (!phase) {
    return (
      <DetailCard title="Fase del percorso">
        <p className="text-base text-muted-foreground">
          Il percorso inizia quando {firstName} attiva l&apos;account.
        </p>
      </DetailCard>
    );
  }

  return (
    <DetailCard
      title="Fase del percorso"
      aside={<Badge variant={PHASE_VARIANTS[phase]}>{CLIENT_PHASE_LABELS[phase]}</Badge>}
    >
      {phaseSince ? (
        <p className="text-base text-foreground">
          {CLIENT_PHASE_LABELS[phase]} dal {formatDay(phaseSince)}.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {nextPhases.includes("paused") ? (
          <ConfirmButton
            pending={pending}
            title={`Mettere in pausa il percorso di ${firstName}?`}
            description="Potrà ancora entrare: vedrà i contenuti fino a oggi, ma non quelli pubblicati da qui in poi."
            confirmLabel="Metti in pausa"
            onConfirm={(close) => change("paused", close)}
          >
            <Pause aria-hidden data-icon="inline-start" />
            Metti in pausa
          </ConfirmButton>
        ) : null}
        {nextPhases.includes("in_progress") ? (
          <ConfirmButton
            variant="default"
            pending={pending}
            title={`Riprendere il percorso di ${firstName}?`}
            description="Torna In percorso e vedrà di nuovo anche i contenuti nuovi."
            confirmLabel="Riprendi"
            onConfirm={(close) => change("in_progress", close)}
          >
            <Play aria-hidden data-icon="inline-start" />
            Riprendi
          </ConfirmButton>
        ) : null}
        {nextPhases.includes("completed") ? (
          <ConfirmButton
            pending={pending}
            title={`Concludere il percorso di ${firstName}?`}
            description="Potrà ancora entrare e rivedere i contenuti fino a oggi. Se serve, potrai riprendere il percorso."
            confirmLabel="Concludi percorso"
            onConfirm={(close) => change("completed", close)}
          >
            <CircleCheckBig aria-hidden data-icon="inline-start" />
            Concludi percorso
          </ConfirmButton>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">Ogni cambio è registrato nello storico.</p>
    </DetailCard>
  );
}
