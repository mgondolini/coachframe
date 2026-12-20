import "server-only";

import type { AccountStatus, StaffRole } from "@/lib/constants";
import { staffDeleteBlock, type StaffDeleteBlock } from "@/lib/team";
import { generateInviteToken, hashInviteToken, inviteExpiresAt } from "@/lib/invites";
import * as authRepository from "@/server/repositories/auth.repository";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as teamRepository from "@/server/repositories/team.repository";
import type { CurrentUser } from "@/server/services/auth.service";
import {
  coachTopicIds,
  listTopics,
  type ReferenceClient,
  referenceClientsByCoach,
  type Topic,
} from "@/server/services/coaches.service";
import { inviteWhatsAppUrl } from "@/server/services/invites.service";

function fullName(first: string, last: string): string {
  return `${first} ${last}`.trim();
}

export type TeamMember = {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: StaffRole;
  status: AccountStatus;
  /** Clienti di cui è coach di riferimento per almeno un tema (A-13). */
  clientsCount: number;
  /** Clienti e temi da riassegnare prima di disattivare o eliminare (ST-06). */
  referenceClients: ReferenceClient[];
  /** Temi seguiti, nell'ordine dei temi. */
  topics: Topic[];
  isSelf: boolean;
};

export type TeamInvite = {
  id: string;
  fullName: string;
  phone: string;
  role: StaffRole;
  sentAt: string;
  expired: boolean;
};

export type Team = { members: TeamMember[]; invites: TeamInvite[]; topics: Topic[] };

/** Elenco del team (A-13): persone con account e inviti ancora aperti. */
export async function listTeam(user: CurrentUser): Promise<Team> {
  const [members, references, invites, topics, followed] = await Promise.all([
    teamRepository.listStaffMembers(),
    referenceClientsByCoach(),
    teamRepository.listOpenStaffInvites(),
    listTopics(),
    coachTopicIds(),
  ]);
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls(
    members.flatMap((member) => (member.avatar_path ? [member.avatar_path] : [])),
  );
  const now = Date.now();

  return {
    members: members.map((member) => ({
      id: member.id,
      fullName: fullName(member.first_name, member.last_name),
      email: member.email,
      avatarUrl: member.avatar_path ? (avatarUrls.get(member.avatar_path) ?? null) : null,
      role: member.role === "admin" ? "admin" : "coach",
      status: member.status,
      clientsCount: references.get(member.id)?.length ?? 0,
      referenceClients: references.get(member.id) ?? [],
      topics: topics.filter((topic) => followed.get(member.id)?.includes(topic.id)),
      isSelf: member.id === user.id,
    })),
    invites: invites.map((invite) => ({
      id: invite.id,
      fullName: fullName(invite.first_name, invite.last_name),
      phone: invite.phone,
      role: invite.role === "admin" ? "admin" : "coach",
      sentAt: invite.sent_at,
      expired: new Date(invite.expires_at).getTime() <= now,
    })),
    topics,
  };
}

export type StaffInviteOutcome =
  | { ok: true; whatsAppUrl: string }
  | { ok: false; reason: "phone_taken" | "not_found" | "not_allowed" };

/** "Invita coach" (A-14): invito e link wa.me, come per i clienti. */
export async function inviteCoach(
  input: { firstName: string; lastName: string; phone: string; role: StaffRole },
  siteUrl: string,
): Promise<StaffInviteOutcome> {
  const token = generateInviteToken();
  const created = await teamRepository.createStaffInvite({
    ...input,
    tokenHash: hashInviteToken(token),
    expiresAt: inviteExpiresAt(new Date()),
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
  };
}

/** "Invia nuovo link": annulla il precedente (N-02). */
export async function resendStaffInvite(
  inviteId: string,
  siteUrl: string,
): Promise<StaffInviteOutcome> {
  const invite = await teamRepository.getOpenStaffInvite(inviteId);
  if (!invite) return { ok: false, reason: "not_found" };
  const token = generateInviteToken();
  const renewed = await teamRepository.renewStaffInvite({
    inviteId,
    tokenHash: hashInviteToken(token),
    expiresAt: inviteExpiresAt(new Date()),
  });
  if (!renewed.ok) return renewed;
  return {
    ok: true,
    whatsAppUrl: await inviteWhatsAppUrl({
      phone: invite.phone,
      firstName: invite.first_name,
      token,
      siteUrl,
    }),
  };
}

export const revokeStaffInvite = teamRepository.revokeStaffInvite;

/**
 * Disattiva o riattiva una coach (A-13, ST-06, S-07): stato nel profilo, poi il blocco in
 * Supabase Auth, che chiude anche le sessioni aperte.
 */
export async function setStaffDisabled(
  user: CurrentUser,
  userId: string,
  disabled: boolean,
): Promise<teamRepository.SetStaffDisabledResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  const result = await teamRepository.setStaffDisabled({ userId, disabled, actorId: user.id });
  if (!result.ok) return result;
  await authRepository.setUserBanned(userId, disabled);
  return { ok: true };
}

export type DeleteStaffResult =
  { ok: true } | { ok: false; reason: StaffDeleteBlock | "not_found" };

/**
 * Elimina una coach (A-13): account e profilo spariscono, moduli e video che ha creato
 * restano senza autrice. Le regole sono quelle di staffDeleteBlock; se nel frattempo le è
 * stato assegnato un cliente, il database blocca l'eliminazione.
 */
export async function deleteStaffMember(
  user: CurrentUser,
  userId: string,
): Promise<DeleteStaffResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  const member = await teamRepository.getStaffMemberForDelete(userId);
  if (!member) return { ok: false, reason: "not_found" };
  const block = staffDeleteBlock({
    actor: { id: user.id, role: user.role },
    target: { id: userId, role: member.role },
    clientsCount: member.clientsCount,
  });
  if (block) return { ok: false, reason: block };

  if (!(await authRepository.deleteUserChecked(userId))) {
    const again = await teamRepository.getStaffMemberForDelete(userId);
    if (again && again.clientsCount > 0) return { ok: false, reason: "has_clients" };
    throw new Error("Eliminazione della coach non riuscita.");
  }
  if (member.avatarPath) await avatarsRepository.removeAvatarAsAdmin(member.avatarPath);
  return { ok: true };
}
