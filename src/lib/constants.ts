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
