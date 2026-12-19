import type { ClientAccountStatus } from "@/lib/constants";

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

/** Vero se si può mandare un invito: cliente non ancora attivo né disattivato (N-01). */
export function canSendInvite(stored: StoredClientStatus): boolean {
  return stored === "to_invite" || stored === "invited";
}
