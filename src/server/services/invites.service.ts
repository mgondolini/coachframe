import "server-only";

import { getTranslations } from "next-intl/server";

import {
  generateInviteToken,
  getInviteState,
  hashInviteToken,
  inviteExpiresAt,
  isWellFormedInviteToken,
} from "@/lib/invites";
import { whatsAppUrl } from "@/lib/phone";
import * as authRepository from "@/server/repositories/auth.repository";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as clientsRepository from "@/server/repositories/clients.repository";
import * as invitesRepository from "@/server/repositories/invites.repository";
import * as teamRepository from "@/server/repositories/team.repository";
import { getAppName } from "@/server/services/settings.service";
import type { AddClientOutput } from "@/server/validation/clients.schema";

export type SendInviteOutcome =
  { ok: true; whatsAppUrl: string } | { ok: false; reason: "not_found" | "not_invitable" };

/**
 * Nuovo link di invito (N-02): token monouso valido 14 giorni, salvato solo come hash.
 * Annulla il link precedente e restituisce il link wa.me con il messaggio (N-05).
 */
export async function sendInvite(clientId: string, siteUrl: string): Promise<SendInviteOutcome> {
  const client = await clientsRepository.getClientForInvite(clientId);
  if (!client) return { ok: false, reason: "not_found" };

  const token = generateInviteToken();
  const result = await clientsRepository.createInvite({
    clientId,
    tokenHash: hashInviteToken(token),
    expiresAt: inviteExpiresAt(new Date()),
  });
  if (!result.ok) return { ok: false, reason: "not_invitable" };

  return {
    ok: true,
    whatsAppUrl: await inviteWhatsAppUrl({
      phone: client.phone,
      firstName: client.first_name,
      token,
      siteUrl,
    }),
  };
}

export type CreateClientAndInviteOutcome =
  | { ok: true; whatsAppUrl: string; inviteUrl: string }
  | { ok: false; reason: "phone_taken" | "email_taken" | "not_allowed" };

/**
 * "Aggiungi e invita" (A-02, N-01, N-02): crea il cliente e il link di invito (monouso,
 * 14 giorni, salvato solo come hash) nella stessa transazione; stato "Invito inviato".
 * Restituisce il link wa.me con il messaggio (N-05) e il link da copiare.
 */
export async function createClientAndInvite(
  input: AddClientOutput,
  siteUrl: string,
): Promise<CreateClientAndInviteOutcome> {
  const token = generateInviteToken();
  const created = await clientsRepository.createClient({
    ...input,
    invite: { tokenHash: hashInviteToken(token), expiresAt: inviteExpiresAt(new Date()) },
  });
  if (!created.ok) return created;

  return {
    ok: true,
    whatsAppUrl: await inviteWhatsAppUrl({
      phone: input.phone,
      firstName: input.firstName,
      token,
      siteUrl,
    }),
    inviteUrl: inviteLink(siteUrl, token),
  };
}

function inviteLink(siteUrl: string, token: string): string {
  return `${siteUrl}/invito/${token}`;
}

/** Link wa.me con il messaggio di invito (N-05: solo nome dell'app e link), per clienti e coach. */
export async function inviteWhatsAppUrl(input: {
  phone: string;
  firstName: string;
  token: string;
  siteUrl: string;
}): Promise<string> {
  const [appName, t] = await Promise.all([getAppName(), getTranslations("whatsapp")]);
  const link = inviteLink(input.siteUrl, input.token);
  return whatsAppUrl(input.phone, t("inviteMessage", { name: input.firstName, appName, link }));
}

export type InvitePreview =
  | {
      valid: true;
      /** activation: primo accesso (N-07). password: nuovo link a un cliente attivo (N-02). */
      kind: "activation";
      /** client: cliente (N-07). staff: coach invitata dal Team (A-14). */
      audience: "client" | "staff";
      firstName: string;
      lastName: string;
      phone: string;
      email: string;
    }
  | { valid: true; kind: "password"; firstName: string; userId: string; email: string }
  | { valid: false };

/** Dati precompilati della pagina di invito. Qualsiasi problema dà lo stesso esito (N-03). */
export async function previewInvite(token: string): Promise<InvitePreview> {
  if (!isWellFormedInviteToken(token)) return { valid: false };
  const tokenHash = hashInviteToken(token);
  const invite = await invitesRepository.findInviteByTokenHash(tokenHash);
  if (!invite) return previewStaffInvite(tokenHash);
  if (
    getInviteState(
      { expiresAt: invite.expires_at, usedAt: invite.used_at, revokedAt: invite.revoked_at },
      new Date(),
    ) !== "valid"
  ) {
    return { valid: false };
  }

  const { client } = invite;
  if (client.account_status === "invited" && !client.user_id) {
    return {
      valid: true,
      kind: "activation",
      audience: "client",
      firstName: client.first_name,
      lastName: client.last_name,
      phone: client.phone,
      email: client.email ?? "",
    };
  }
  if (client.account_status === "active" && client.user_id && client.profile) {
    return {
      valid: true,
      kind: "password",
      firstName: client.first_name,
      userId: client.user_id,
      email: client.profile.email,
    };
  }
  return { valid: false };
}

/** Invito di una coach (A-14): stessi dati del cliente, email da scegliere. */
async function previewStaffInvite(tokenHash: string): Promise<InvitePreview> {
  const invite = await teamRepository.findStaffInviteByTokenHash(tokenHash);
  if (
    !invite ||
    getInviteState(
      { expiresAt: invite.expires_at, usedAt: invite.used_at, revokedAt: invite.revoked_at },
      new Date(),
    ) !== "valid"
  ) {
    return { valid: false };
  }
  return {
    valid: true,
    kind: "activation",
    audience: "staff",
    firstName: invite.first_name,
    lastName: invite.last_name,
    phone: invite.phone,
    email: "",
  };
}

export type AcceptInviteOutcome =
  { ok: true } | { ok: false; reason: "invalid_invite" | "email_exists" | "weak_password" };

/**
 * Attivazione dall'invito (N-07): crea l'utente con la secret key, carica l'avatar e collega
 * il cliente con la funzione activate_client_invite, in un'unica transazione del database.
 * Se un passo fallisce, utente e immagine appena creati vengono tolti.
 */
export async function acceptInvite(input: {
  token: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  privacyAccepted: boolean;
  avatar: Blob;
  avatarType: string;
}): Promise<AcceptInviteOutcome> {
  const preview = await previewInvite(input.token);
  if (!preview.valid || preview.kind !== "activation")
    return { ok: false, reason: "invalid_invite" };

  const created = await authRepository.createConfirmedUser({
    email: input.email,
    password: input.password,
    firstName: input.firstName,
    lastName: input.lastName,
    privacyAccepted: input.privacyAccepted,
  });
  if (!created.ok) {
    if (created.reason === "unknown") throw new Error("Creazione dell'utente non riuscita.");
    return { ok: false, reason: created.reason };
  }

  let avatarPath: string | null = null;
  try {
    avatarPath = await avatarsRepository.uploadAvatarForNewUser(
      created.userId,
      input.avatar,
      input.avatarType,
    );
    const tokenHash = hashInviteToken(input.token);
    const activated: { ok: true } | { ok: false; reason?: "invalid_invite" | "email_exists" } =
      preview.audience === "staff"
        ? await teamRepository.activateStaffInvite({
            tokenHash,
            userId: created.userId,
            firstName: input.firstName,
            lastName: input.lastName,
            avatarPath,
          })
        : await invitesRepository.activateInvite({
            tokenHash,
            userId: created.userId,
            firstName: input.firstName,
            lastName: input.lastName,
            email: input.email,
            avatarPath,
          });
    if (!activated.ok) {
      await rollback(created.userId, avatarPath);
      return { ok: false, reason: activated.reason ?? "invalid_invite" };
    }
  } catch (error) {
    await rollback(created.userId, avatarPath);
    throw error;
  }

  return { ok: true };
}

async function rollback(userId: string, avatarPath: string | null) {
  if (avatarPath) await avatarsRepository.removeAvatarAsAdmin(avatarPath);
  await authRepository.deleteUser(userId);
}

export type ResetPasswordOutcome =
  { ok: true; email: string } | { ok: false; reason: "invalid_invite" | "weak_password" };

/**
 * Nuova password dal link di WhatsApp (N-02), per chi l'ha dimenticata e non riceve email.
 * Prima la password (se è rifiutata il link resta valido per riprovare), poi il link si
 * segna come usato, con l'evento nello storico.
 */
export async function resetPasswordWithInvite(input: {
  token: string;
  password: string;
}): Promise<ResetPasswordOutcome> {
  const preview = await previewInvite(input.token);
  if (!preview.valid || preview.kind !== "password") return { ok: false, reason: "invalid_invite" };

  const updated = await authRepository.setUserPassword(preview.userId, input.password);
  if (!updated.ok) {
    if (updated.reason === "weak_password") return { ok: false, reason: "weak_password" };
    throw new Error("Impostazione della nuova password non riuscita.");
  }

  const consumed = await invitesRepository.consumePasswordInvite(hashInviteToken(input.token));
  if (!consumed.ok) return { ok: false, reason: "invalid_invite" };
  return { ok: true, email: preview.email };
}
