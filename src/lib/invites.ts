import { createHash, randomBytes } from "node:crypto";

import { INVITE_VALIDITY_DAYS } from "@/lib/constants";
import { INVITE_TOKEN_PATTERN } from "@/lib/invites-token-pattern";

/**
 * Token degli inviti WhatsApp (N-02, N-07). Il token va solo nel link; nel database si salva
 * l'hash SHA-256, così chi legge il database non può ricostruire i link.
 * Solo lato server: usa node:crypto.
 */

/** 32 byte casuali in base64url: 43 caratteri, sicuri in un URL. */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isWellFormedInviteToken(token: string): boolean {
  return INVITE_TOKEN_PATTERN.test(token);
}

/** Hash esadecimale (64 caratteri) salvato in client_invites.token_hash. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function inviteExpiresAt(sentAt: Date): Date {
  return new Date(sentAt.getTime() + INVITE_VALIDITY_DAYS * DAY_MS);
}

export type InviteState = "valid" | "expired" | "used" | "revoked";

export type InviteDates = {
  expiresAt: Date | string;
  usedAt: Date | string | null;
  revokedAt: Date | string | null;
};

/** Stato di un invito in un momento dato. Usato e annullato contano più della scadenza. */
export function getInviteState(invite: InviteDates, now: Date): InviteState {
  if (invite.usedAt) return "used";
  if (invite.revokedAt) return "revoked";
  return new Date(invite.expiresAt).getTime() > now.getTime() ? "valid" : "expired";
}
