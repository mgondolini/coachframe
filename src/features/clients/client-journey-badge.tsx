import { Badge } from "@/components/ui/badge";
import { CLIENT_JOURNEY_LABELS, type ClientJourney } from "@/lib/constants";

const VARIANTS = {
  in_progress: "aqua",
  awaiting: "peach",
  paused: "secondary",
  completed: "outline",
} as const satisfies Record<ClientJourney, string>;

/** Stato del percorso (A-01): fase, o "In attesa di attivazione". */
export function ClientJourneyBadge({ journey }: { journey: ClientJourney }) {
  return <Badge variant={VARIANTS[journey]}>{CLIENT_JOURNEY_LABELS[journey]}</Badge>;
}
