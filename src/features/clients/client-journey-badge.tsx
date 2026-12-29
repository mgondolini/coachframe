import { Badge } from "@/components/ui/badge";
import { type ClientJourney } from "@/lib/constants";
import { useTranslations } from "next-intl";
import { enumKey } from "@/i18n/keys";

const VARIANTS = {
  in_progress: "success",
  awaiting: "sand",
  paused: "secondary",
  completed: "outline",
} as const satisfies Record<ClientJourney, string>;

/** Stato del percorso (A-01): fase, o "In attesa di attivazione". */
export function ClientJourneyBadge({ journey }: { journey: ClientJourney }) {
  const t = useTranslations("clients.journey");
  return <Badge variant={VARIANTS[journey]}>{t(enumKey(journey))}</Badge>;
}
