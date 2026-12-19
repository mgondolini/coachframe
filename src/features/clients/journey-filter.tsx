import Link from "next/link";

import { CLIENT_JOURNEY_SLUGS, CLIENT_JOURNEYS, type ClientJourney } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { enumKey } from "@/i18n/keys";

type JourneyFilterProps = {
  current: ClientJourney | null;
  counts: Record<ClientJourney | "all", number>;
  /** Altri filtri attivi (coach, ricerca), da mantenere cambiando stato. */
  params: Record<string, string>;
};

function href(params: Record<string, string>, journey: ClientJourney | null): string {
  const search = new URLSearchParams(params);
  search.delete("stato");
  if (journey) search.set("stato", CLIENT_JOURNEY_SLUGS[journey]);
  const query = search.toString();
  return query ? `/admin/clienti?${query}` : "/admin/clienti";
}

/** Filtri per stato del percorso con il conteggio (A-01). */
export function JourneyFilter({ current, counts, params }: JourneyFilterProps) {
  const t = useTranslations("clients");
  const options = [
    { journey: null, label: t("filters.all"), count: counts.all },
    ...CLIENT_JOURNEYS.map((journey) => ({
      journey,
      label: t(`journey.${enumKey(journey)}`),
      count: counts[journey],
    })),
  ];

  return (
    <nav aria-label={t("filters.byJourney")}>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.journey === current;
          return (
            <li key={option.journey ?? "all"}>
              <Link
                href={href(params, option.journey)}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-transparent bg-brand text-brand-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted",
                )}
              >
                {option.label}
                <span aria-hidden>·</span>
                <span className="sr-only">:</span>
                <span>{option.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
