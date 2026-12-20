import {
  CLIENT_JOURNEY_SLUGS,
  CLIENT_JOURNEYS,
  type ClientAccountStatus,
  type ClientJourney,
  type ClientPhase,
} from "@/lib/constants";

/** Stato salvato nel database (senza "expired", che si calcola). */
export type StoredClientStatus = Exclude<ClientAccountStatus, "expired">;

/**
 * Stato da mostrare: un cliente "Invito inviato" con l'ultimo link scaduto è "Invito scaduto".
 */
export function displayClientStatus(
  stored: StoredClientStatus,
  lastInviteExpiresAt: Date | string | null,
  now: Date,
): ClientAccountStatus {
  if (stored !== "invited" || !lastInviteExpiresAt) return stored;
  return new Date(lastInviteExpiresAt).getTime() > now.getTime() ? "invited" : "expired";
}

/** Vero se il cliente non ha ancora un account: l'invito è l'azione principale (N-01). */
export function isAwaitingActivation(stored: StoredClientStatus): boolean {
  return stored === "to_invite" || stored === "invited";
}

/**
 * Vero se si può mandare un link: per attivare l'account, o a un cliente attivo che ha
 * dimenticato la password (N-02). Mai a un account disattivato.
 */
export function canSendInvite(stored: StoredClientStatus): boolean {
  return stored !== "disabled";
}

/** Stato del percorso (A-01): la fase, o "in attesa" finché il cliente non si attiva. */
export function clientJourney(phase: ClientPhase | null): ClientJourney {
  return phase ?? "awaiting";
}

/** Fasi raggiungibili da quella attuale (A-05). Un percorso concluso si può riprendere. */
export function nextPhases(phase: ClientPhase | null): ClientPhase[] {
  switch (phase) {
    case "in_progress":
      return ["paused", "completed"];
    case "paused":
      return ["in_progress", "completed"];
    case "completed":
      return ["in_progress"];
    default:
      return [];
  }
}

export type ClientFilters = {
  journey: ClientJourney | null;
  coachId: string | null;
  /** "I miei clienti" (?coach=miei): la pagina lo trasforma nell'id di chi è collegato. */
  mine: boolean;
  query: string;
};

/** Valore di ?coach= per "I miei clienti". */
export const MY_CLIENTS_PARAM = "miei";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Filtri dell'elenco dall'indirizzo (?stato=, ?coach=, ?q=). Valori sconosciuti: ignorati. */
export function parseClientFilters(
  params: Record<string, string | string[] | undefined>,
): ClientFilters {
  const slug = first(params.stato);
  const coach = first(params.coach);
  return {
    journey: CLIENT_JOURNEYS.find((journey) => CLIENT_JOURNEY_SLUGS[journey] === slug) ?? null,
    coachId: UUID_PATTERN.test(coach) ? coach.toLowerCase() : null,
    mine: coach === MY_CLIENTS_PARAM,
    query: first(params.q).trim().slice(0, 100),
  };
}

/** Confronto senza maiuscole e accenti: "elena" trova "Èlena". */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

type FilterableClient = {
  fullName: string;
  email: string | null;
  /** Coach di riferimento per almeno un tema. */
  coachIds: readonly string[];
  journey: ClientJourney;
};

/**
 * Applica coach (di riferimento per almeno un tema) e ricerca, poi conta i clienti per stato del percorso (i numeri dei filtri)
 * e infine applica lo stato scelto.
 */
export function filterClients<T extends FilterableClient>(
  clients: T[],
  filters: Pick<ClientFilters, "journey" | "coachId" | "query">,
): { rows: T[]; counts: Record<ClientJourney | "all", number> } {
  const query = normalizeSearch(filters.query);
  const base = clients.filter(
    (client) =>
      (!filters.coachId || client.coachIds.includes(filters.coachId)) &&
      (!query ||
        normalizeSearch(client.fullName).includes(query) ||
        normalizeSearch(client.email ?? "").includes(query)),
  );

  const counts = { all: base.length, in_progress: 0, awaiting: 0, paused: 0, completed: 0 };
  for (const client of base) counts[client.journey] += 1;

  const rows = filters.journey ? base.filter((client) => client.journey === filters.journey) : base;
  return { rows, counts };
}

/** Età compiuta a una data, per "14 marzo 1988 (38 anni)". */
export function ageOn(birthDate: string, today: Date): number {
  const [year, month, day] = birthDate.split("-").map(Number) as [number, number, number];
  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}
