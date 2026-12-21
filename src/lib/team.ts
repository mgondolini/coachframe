import type { Role } from "@/lib/constants";

export type StaffDeleteBlock = "not_allowed" | "self" | "not_coach" | "has_clients";

/**
 * Regole per eliminare una persona del team: solo l'admin, mai sé stessa, solo chi ha il
 * ruolo Coach e nessun cliente di riferimento (come per la disattivazione, ST-06).
 * Restituisce il motivo del blocco, oppure null se si può eliminare.
 */
export function staffDeleteBlock(input: {
  actor: { id: string; role: Role };
  target: { id: string; role: Role };
  clientsCount: number;
}): StaffDeleteBlock | null {
  if (input.actor.role !== "admin") return "not_allowed";
  if (input.actor.id === input.target.id) return "self";
  if (input.target.role !== "coach") return "not_coach";
  if (input.clientsCount > 0) return "has_clients";
  return null;
}
