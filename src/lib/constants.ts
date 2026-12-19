/**
 * Costanti di dominio. I tipi si ricavano da qui, così valori ed etichette
 * restano in un solo posto. I valori coincidono con gli enum del database.
 */

export const ROLES = ["admin", "coach", "client"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  coach: "Coach",
  client: "Cliente",
};

/** Ruoli dello staff: usano l'area /admin. */
export const STAFF_ROLES: readonly Role[] = ["admin", "coach"];

/** Area di destinazione di ogni ruolo dopo il login. */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  coach: "/admin",
  client: "/app",
};

export const ACCOUNT_STATUSES = ["active", "disabled"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  active: "Attivo",
  disabled: "Disattivato",
};

/** Lunghezza minima della password: la stessa di supabase/config.jsonc. */
export const PASSWORD_MIN_LENGTH = 8;

/** Stato dell'account cliente. "expired" non è nel database: si calcola dall'ultimo invito. */
export const CLIENT_ACCOUNT_STATUSES = [
  "to_invite",
  "invited",
  "expired",
  "active",
  "disabled",
] as const;
export type ClientAccountStatus = (typeof CLIENT_ACCOUNT_STATUSES)[number];

export const CLIENT_ACCOUNT_STATUS_LABELS: Record<ClientAccountStatus, string> = {
  to_invite: "Da invitare",
  invited: "Invito inviato",
  expired: "Invito scaduto",
  active: "Attivo",
  disabled: "Disattivato",
};

export const CLIENT_PHASES = ["in_progress", "paused", "completed"] as const;
export type ClientPhase = (typeof CLIENT_PHASES)[number];

export const CLIENT_PHASE_LABELS: Record<ClientPhase, string> = {
  in_progress: "In percorso",
  paused: "In pausa",
  completed: "Concluso",
};

/**
 * Stato del percorso nell'elenco clienti (A-01): la fase, oppure "In attesa di attivazione"
 * finché il cliente non ha un account. È indipendente dallo stato dell'account (ST-01).
 */
export const CLIENT_JOURNEYS = ["in_progress", "awaiting", "paused", "completed"] as const;
export type ClientJourney = (typeof CLIENT_JOURNEYS)[number];

export const CLIENT_JOURNEY_LABELS: Record<ClientJourney, string> = {
  in_progress: "In percorso",
  awaiting: "In attesa di attivazione",
  paused: "In pausa",
  completed: "Concluso",
};

/** Valori del filtro ?stato= nell'indirizzo dell'elenco clienti. */
export const CLIENT_JOURNEY_SLUGS: Record<ClientJourney, string> = {
  in_progress: "in-percorso",
  awaiting: "in-attesa",
  paused: "in-pausa",
  completed: "concluso",
};

export const NOTE_MAX_LENGTH = 5000;

/** Giorni di validità del link di invito (N-02). */
export const INVITE_VALIDITY_DAYS = 14;

/** Immagine del profilo (P-01): file di partenza e lato del quadrato salvato. */
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIZE_PX = 512;
export const AVATAR_INPUT_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif"] as const;

/** Link di invito scaduto, usato o annullato (N-03): non dice se il numero esiste. */
export const INVALID_INVITE_MESSAGE =
  "Questo link non è più valido. Chiedi alla tua coach un nuovo link.";
