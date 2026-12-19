import "server-only";

import { canSendInvite, displayClientStatus } from "@/lib/clients";
import type { ClientAccountStatus, ClientPhase, Role } from "@/lib/constants";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as clientsRepository from "@/server/repositories/clients.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";
import type { CurrentUser } from "@/server/services/auth.service";

export type ClientListItem = {
  id: string;
  fullName: string;
  email: string | null;
  avatarUrl: string | null;
  phone: string;
  status: ClientAccountStatus;
  phase: ClientPhase | null;
  coachName: string;
  lastInviteSentAt: string | null;
  canInvite: boolean;
  createdAt: string;
};

function fullName(first: string, last: string): string {
  return `${first} ${last}`.trim();
}

export async function listClients(): Promise<ClientListItem[]> {
  const rows = await clientsRepository.listClients();
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls(
    rows.flatMap((row) => (row.profile?.avatar_path ? [row.profile.avatar_path] : [])),
  );
  const now = new Date();

  return rows.map((row) => {
    const lastInvite = row.invites[0] ?? null;
    return {
      id: row.id,
      fullName: fullName(row.first_name, row.last_name),
      email: row.profile?.email ?? row.email,
      avatarUrl: row.profile?.avatar_path
        ? (avatarUrls.get(row.profile.avatar_path) ?? null)
        : null,
      phone: row.phone,
      status: displayClientStatus(row.account_status, lastInvite?.expires_at ?? null, now),
      phase: row.phase,
      coachName: row.coach ? fullName(row.coach.first_name, row.coach.last_name) : "—",
      lastInviteSentAt: lastInvite?.sent_at ?? null,
      canInvite: canSendInvite(row.account_status),
      createdAt: row.created_at,
    };
  });
}

export type StaffOption = { id: string; name: string; role: Role };

export async function listCoachOptions(): Promise<StaffOption[]> {
  const staff = await profilesRepository.listActiveStaff();
  return staff.map((person) => ({
    id: person.id,
    name: fullName(person.first_name, person.last_name) || "Senza nome",
    role: person.role,
  }));
}

/**
 * Coach di riferimento proposta per un nuovo cliente (ST-05): l'admin propone sé stessa,
 * per una coach si usa l'admin (la prima, se sono più d'una).
 */
export function defaultCoachId(user: CurrentUser, options: StaffOption[]): string | null {
  if (user.role === "admin") return user.id;
  return options.find((option) => option.role === "admin")?.id ?? null;
}

export type CreateClientOutcome =
  { ok: true; id: string } | { ok: false; reason: "phone_taken" | "invalid_coach" };

/** Solo l'admin sceglie la coach di riferimento; per una coach vale quella proposta. */
export async function createClient(
  user: CurrentUser,
  input: { firstName: string; lastName: string; phone: string; email: string; coachId?: string },
): Promise<CreateClientOutcome> {
  const options = await listCoachOptions();
  const coachId =
    user.role === "admin" && input.coachId ? input.coachId : defaultCoachId(user, options);
  if (!coachId || !options.some((option) => option.id === coachId)) {
    return { ok: false, reason: "invalid_coach" };
  }
  return clientsRepository.createClient({
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phone,
    email: input.email,
    coachId,
  });
}
