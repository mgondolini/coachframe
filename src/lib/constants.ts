/**
 * Costanti di dominio. I tipi si ricavano da qui, così valori ed etichette
 * restano in un solo posto.
 */

export const ROLES = ["admin", "coach", "cliente"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  coach: "Coach",
  cliente: "Cliente",
};

/** Area di destinazione di ogni ruolo dopo il login. */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  coach: "/admin",
  cliente: "/app",
};
