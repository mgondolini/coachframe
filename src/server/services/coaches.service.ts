import "server-only";

import { pickCoachContact } from "@/lib/coach-contact";

import * as coachesRepository from "@/server/repositories/coaches.repository";
import type { ClientCoachRow } from "@/server/repositories/clients.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";
import type { CurrentUser } from "@/server/services/auth.service";
import type { Role } from "@/lib/constants";

function fullName(first: string, last: string): string {
  return `${first} ${last}`.trim();
}

// ---------------------------------------------------------------------------
// Temi
// ---------------------------------------------------------------------------

export type Topic = { id: string; name: string; color: string };

export async function listTopics(): Promise<Topic[]> {
  const rows = await coachesRepository.listActiveTopics();
  return rows.map(({ id, name, color }) => ({ id, name, color }));
}

/** Temi seguiti da ogni coach (coach → id dei temi). */
export async function coachTopicIds(): Promise<Map<string, string[]>> {
  const rows = await coachesRepository.listCoachTopics();
  const map = new Map<string, string[]>();
  for (const row of rows) map.set(row.coach_id, [...(map.get(row.coach_id) ?? []), row.topic_id]);
  return map;
}

/** Per ogni tema, i coach che lo seguono: "Aggiungi tema" propone il primo (A-05). */
export async function topicCoachIds(): Promise<Record<string, string[]>> {
  const rows = await coachesRepository.listCoachTopics();
  const result: Record<string, string[]> = {};
  for (const row of rows) result[row.topic_id] = [...(result[row.topic_id] ?? []), row.coach_id];
  return result;
}

// ---------------------------------------------------------------------------
// Coach di riferimento di un cliente
// ---------------------------------------------------------------------------

export type ReferenceCoach = {
  topic: Topic;
  coachId: string;
  coachName: string;
  coachRole: Role;
  avatarPath: string | null;
  since: string;
};

/** Righe del database ordinate come i temi; quelle senza tema o coach si scartano. */
export function referenceCoaches(rows: ClientCoachRow[]): ReferenceCoach[] {
  const complete = rows.flatMap((row) =>
    row.topic && row.coach ? [{ ...row, topic: row.topic, coach: row.coach }] : [],
  );
  complete.sort(
    (a, b) => a.topic.position - b.topic.position || a.topic.name.localeCompare(b.topic.name, "it"),
  );
  return complete.map((row) => ({
    topic: { id: row.topic.id, name: row.topic.name, color: row.topic.color },
    coachId: row.coach.id,
    coachName: fullName(row.coach.first_name, row.coach.last_name),
    coachRole: row.coach.role,
    avatarPath: row.coach.avatar_path,
    since: row.created_at,
  }));
}

export type CoachChangeResult =
  { ok: true } | { ok: false; reason: "not_allowed" | "not_found" | "invalid" };

/** Coach attivo dello staff, che si può scegliere come riferimento. */
async function isActiveStaff(coachId: string): Promise<boolean> {
  const staff = await profilesRepository.listActiveStaff();
  return staff.some((person) => person.id === coachId);
}

/** Assegna o cambia il coach di un tema: solo l'admin (ST-05, S-03). */
export async function setClientCoach(
  user: CurrentUser,
  input: { clientId: string; topicId: string; coachId: string },
): Promise<CoachChangeResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  if (!(await isActiveStaff(input.coachId))) return { ok: false, reason: "invalid" };
  return coachesRepository.setClientCoach(input);
}

/** Toglie il coach di un tema: solo l'admin. */
export async function removeClientCoach(
  user: CurrentUser,
  input: { clientId: string; topicId: string },
): Promise<CoachChangeResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  return coachesRepository.removeClientCoach(input);
}

/** Temi seguiti da un coach (A-13): solo l'admin, solo temi attivi. */
export async function setCoachTopics(
  user: CurrentUser,
  coachId: string,
  topicIds: string[],
): Promise<CoachChangeResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  return coachesRepository.setCoachTopics(coachId, [...new Set(topicIds)]);
}

// ---------------------------------------------------------------------------
// Team: per ogni coach, i clienti di cui è di riferimento e per quali temi (ST-06)
// ---------------------------------------------------------------------------

export type ReferenceClient = { clientId: string; clientName: string; topics: string[] };

export async function referenceClientsByCoach(): Promise<Map<string, ReferenceClient[]>> {
  const rows = await coachesRepository.listReferenceAssignments();
  const sorted = [...rows].sort((a, b) => (a.topic?.position ?? 0) - (b.topic?.position ?? 0));
  const byCoach = new Map<string, Map<string, ReferenceClient>>();
  for (const row of sorted) {
    if (!row.client || !row.topic) continue;
    const clients = byCoach.get(row.coach_id) ?? new Map<string, ReferenceClient>();
    const entry = clients.get(row.client.id) ?? {
      clientId: row.client.id,
      clientName: fullName(row.client.first_name, row.client.last_name),
      topics: [],
    };
    entry.topics.push(row.topic.name);
    clients.set(row.client.id, entry);
    byCoach.set(row.coach_id, clients);
  }
  return new Map(
    [...byCoach].map(([coachId, clients]) => [
      coachId,
      [...clients.values()].sort((a, b) => a.clientName.localeCompare(b.clientName, "it")),
    ]),
  );
}

// ---------------------------------------------------------------------------
// Lato cliente
// ---------------------------------------------------------------------------

/** Coach di riferimento del cliente che chiede, con il tema e il cellulare. */
export const listMyCoachContacts = coachesRepository.listMyCoaches;

/**
 * Coach da contattare per "Chiedi come sbloccarlo" (V-03): quello del tema del modulo, o il
 * primo che ha un cellulare.
 */
export function coachContact(
  coaches: coachesRepository.MyCoachRow[],
  topicId: string | null,
): { firstName: string; name: string; phone: string } | null {
  const coach = pickCoachContact(coaches, topicId);
  if (!coach) return null;
  return {
    firstName: coach.firstName,
    name: fullName(coach.firstName, coach.lastName),
    phone: coach.phone,
  };
}
