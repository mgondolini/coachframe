import "server-only";

import {
  canSendInvite,
  type ClientFilters,
  clientJourney,
  displayClientStatus,
  filterClients,
  isAwaitingActivation,
  nextPhases,
} from "@/lib/clients";
import { percent } from "@/lib/client-progress";
import {
  type ClientAccountStatus,
  type ClientJourney,
  type ClientPhase,
  CLIENT_PHASES,
  type Role,
} from "@/lib/constants";
import * as authRepository from "@/server/repositories/auth.repository";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as clientsRepository from "@/server/repositories/clients.repository";
import * as modulesRepository from "@/server/repositories/modules.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";
import type { CurrentUser } from "@/server/services/auth.service";
import type { AddClientOutput } from "@/server/validation/clients.schema";

function fullName(first: string, last: string): string {
  return `${first} ${last}`.trim();
}

// ---------------------------------------------------------------------------
// Elenco (A-01)
// ---------------------------------------------------------------------------

export type ClientListItem = {
  id: string;
  fullName: string;
  email: string | null;
  avatarUrl: string | null;
  phone: string;
  status: ClientAccountStatus;
  journey: ClientJourney;
  coachId: string;
  coachName: string;
  coachAvatarUrl: string | null;
  createdAt: string;
  activatedAt: string | null;
  /** Cliente non ancora attivo: l'invito su WhatsApp è l'azione principale della riga. */
  awaitingActivation: boolean;
  /** Moduli aperti ("3 di 4") e video visti nei moduli aperti (A-01, A-06). */
  progress: { openModules: number; totalModules: number; seenPercent: number | null };
};

export type ClientList = {
  rows: ClientListItem[];
  counts: Record<ClientJourney | "all", number>;
  /** Clienti in totale, prima dei filtri: distingue "nessun cliente" da "nessun risultato". */
  total: number;
};

function clientProgress(
  summary: modulesRepository.ClientProgressSummary | undefined,
): ClientListItem["progress"] {
  if (!summary) return { openModules: 0, totalModules: 0, seenPercent: null };
  return {
    openModules: summary.openModules,
    totalModules: summary.totalModules,
    seenPercent: percent({ seen: summary.seenVideos, total: summary.totalVideos }),
  };
}

export async function listClients(filters: ClientFilters): Promise<ClientList> {
  const [rows, progress] = await Promise.all([
    clientsRepository.listClients(),
    modulesRepository.listClientProgress(),
  ]);
  const avatarPaths = rows.flatMap((row) =>
    [row.profile?.avatar_path, row.coach?.avatar_path].filter((path): path is string => !!path),
  );
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls([...new Set(avatarPaths)]);
  const urlFor = (path: string | null | undefined) =>
    path ? (avatarUrls.get(path) ?? null) : null;
  const now = new Date();

  const items: ClientListItem[] = rows.map((row) => {
    const lastInvite = row.invites[0] ?? null;
    return {
      id: row.id,
      fullName: fullName(row.first_name, row.last_name),
      email: row.profile?.email ?? row.email,
      avatarUrl: urlFor(row.profile?.avatar_path),
      phone: row.phone,
      status: displayClientStatus(row.account_status, lastInvite?.expires_at ?? null, now),
      journey: clientJourney(row.phase),
      coachId: row.coach_id,
      coachName: row.coach ? fullName(row.coach.first_name, row.coach.last_name) : "—",
      coachAvatarUrl: urlFor(row.coach?.avatar_path),
      createdAt: row.created_at,
      activatedAt: row.activated_at,
      awaitingActivation: isAwaitingActivation(row.account_status),
      progress: clientProgress(progress.get(row.id)),
    };
  });

  return { ...filterClients(items, filters), total: items.length };
}

export type StaffOption = { id: string; name: string; role: Role };

export async function listCoachOptions(): Promise<StaffOption[]> {
  const staff = await profilesRepository.listActiveStaff();
  return staff.map((person) => ({
    id: person.id,
    name: fullName(person.first_name, person.last_name),
    role: person.role,
  }));
}

export type CreateClientOutcome =
  { ok: true; id: string } | { ok: false; reason: "phone_taken" | "email_taken" | "not_allowed" };

/**
 * "Aggiungi" (A-02): cliente "Da invitare", con chi lo crea come coach di riferimento
 * (l'admin la cambia dalla scheda). L'evento "created" va nello storico nella stessa transazione.
 */
export async function createClient(input: AddClientOutput): Promise<CreateClientOutcome> {
  return clientsRepository.createClient({ ...input, invite: null });
}

// ---------------------------------------------------------------------------
// Scheda cliente (A-03…A-05)
// ---------------------------------------------------------------------------

/** Campi dei Dati del cliente, come li registra lo storico. */
export const CLIENT_FIELDS = ["first_name", "last_name", "phone", "email", "birth_date"] as const;
export type ClientField = (typeof CLIENT_FIELDS)[number];

/** Evento dello storico: il testo lo sceglie il componente, da clients.history. */
export type ClientHistoryEvent =
  | {
      type:
        | "created"
        | "activated"
        | "note_updated"
        | "account_disabled"
        | "account_enabled"
        | "password_reset";
    }
  | { type: "module_unlocked" | "module_locked"; moduleTitle: string | null }
  | { type: "invite_sent"; purpose: "password" | "activation" }
  | { type: "phase_changed"; from: ClientPhase | null; to: ClientPhase | null }
  | { type: "coach_changed"; coachName: string | null }
  | { type: "details_updated"; fields: ClientField[] };

/** Chi ha agito: una persona, oppure il sistema (anche al primo accesso). */
export type ClientHistoryAuthor =
  { kind: "person"; name: string } | { kind: "automatic" } | { kind: "automaticFirstLogin" };

export type ClientHistoryItem = {
  id: string;
  at: string;
  event: ClientHistoryEvent;
  author: ClientHistoryAuthor;
};

export type ClientDetail = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email: string | null;
  birthDate: string | null;
  avatarUrl: string | null;
  status: ClientAccountStatus;
  hasAccount: boolean;
  phase: ClientPhase | null;
  phaseSince: string | null;
  nextPhases: ClientPhase[];
  activatedAt: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  coach: { id: string; name: string; role: Role; avatarUrl: string | null; since: string } | null;
  invite: {
    lastSentAt: string | null;
    expiresAt: string | null;
    expired: boolean;
    usedAt: string | null;
    canSend: boolean;
  };
  note: string;
  history: ClientHistoryItem[];
};

function asPhase(value: unknown): ClientPhase | null {
  return (CLIENT_PHASES as readonly unknown[]).includes(value) ? (value as ClientPhase) : null;
}

function historyEvent(
  event: clientsRepository.ClientEventRow,
  names: Map<string, string>,
): ClientHistoryEvent {
  const details = event.details;
  switch (event.type) {
    case "invite_sent":
      return {
        type: "invite_sent",
        purpose: details.purpose === "password" ? "password" : "activation",
      };
    case "phase_changed":
      return { type: "phase_changed", from: asPhase(details.from), to: asPhase(details.to) };
    case "coach_changed":
      return { type: "coach_changed", coachName: names.get(String(details.to)) ?? null };
    case "details_updated": {
      const fields = Array.isArray(details.fields) ? details.fields : [];
      return {
        type: "details_updated",
        fields: fields.filter((field): field is ClientField =>
          (CLIENT_FIELDS as readonly unknown[]).includes(field),
        ),
      };
    }
    case "module_unlocked":
    case "module_locked":
      return {
        type: event.type,
        moduleTitle: typeof details.module_title === "string" ? details.module_title : null,
      };
    default:
      return { type: event.type };
  }
}

function historyAuthor(event: clientsRepository.ClientEventRow): ClientHistoryAuthor {
  if (!event.actor) {
    return event.type === "phase_changed" && !event.details.from
      ? { kind: "automaticFirstLogin" }
      : { kind: "automatic" };
  }
  return { kind: "person", name: fullName(event.actor.first_name, event.actor.last_name) };
}

export async function getClientDetail(id: string): Promise<ClientDetail | null> {
  const row = await clientsRepository.getClientDetail(id);
  if (!row) return null;

  const [note, events, lastCoachChange] = await Promise.all([
    clientsRepository.getClientNote(id),
    clientsRepository.listClientEvents(id),
    clientsRepository.getLastCoachChange(id),
  ]);

  const coachIds = events.flatMap((event) =>
    event.type === "coach_changed" && typeof event.details.to === "string"
      ? [event.details.to]
      : [],
  );
  const people = await profilesRepository.getProfileNames([...new Set(coachIds)]);
  const names = new Map(
    people.map((person) => [person.id, fullName(person.first_name, person.last_name)]),
  );

  const avatarPaths = [row.profile?.avatar_path, row.coach?.avatar_path].filter(
    (path): path is string => !!path,
  );
  const avatarUrls = await avatarsRepository.createSignedAvatarUrls(avatarPaths);
  const urlFor = (path: string | null | undefined) =>
    path ? (avatarUrls.get(path) ?? null) : null;

  const now = new Date();
  const lastInvite = row.invites[0] ?? null;
  const openInvite =
    lastInvite && !lastInvite.used_at && !lastInvite.revoked_at ? lastInvite : null;
  const phaseSince =
    row.phase === "in_progress"
      ? (events.find((event) => event.type === "phase_changed")?.created_at ?? row.activated_at)
      : row.phase_stopped_at;

  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: fullName(row.first_name, row.last_name),
    phone: row.phone,
    email: row.profile?.email ?? row.email,
    birthDate: row.birth_date,
    avatarUrl: urlFor(row.profile?.avatar_path),
    status: displayClientStatus(row.account_status, lastInvite?.expires_at ?? null, now),
    hasAccount: !!row.user_id,
    phase: row.phase,
    phaseSince,
    nextPhases: nextPhases(row.phase),
    activatedAt: row.activated_at,
    createdAt: row.created_at,
    lastSeenAt: row.profile?.last_seen_at ?? null,
    coach: row.coach
      ? {
          id: row.coach.id,
          name: fullName(row.coach.first_name, row.coach.last_name),
          role: row.coach.role,
          avatarUrl: urlFor(row.coach.avatar_path),
          since: lastCoachChange ?? row.created_at,
        }
      : null,
    invite: {
      lastSentAt: lastInvite?.sent_at ?? null,
      expiresAt: openInvite?.expires_at ?? null,
      expired: !!openInvite && new Date(openInvite.expires_at).getTime() <= now.getTime(),
      usedAt: lastInvite?.used_at ?? null,
      canSend: canSendInvite(row.account_status),
    },
    note,
    history: events.map((event) => ({
      id: event.id,
      at: event.created_at,
      event: historyEvent(event, names),
      author: historyAuthor(event),
    })),
  };
}

/**
 * Dati del cliente (A-04). Se cambia l'email di un cliente con account, cambia anche quella
 * con cui entra, in Supabase Auth; se Auth la rifiuta, la scheda torna all'email di prima.
 */
export async function updateClientDetails(input: {
  clientId: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  birthDate: string | null;
}): Promise<clientsRepository.ClientUpdateResult> {
  const before = await clientsRepository.getClientDetail(input.clientId);
  if (!before) return { ok: false, reason: "not_found" };
  const details = input;
  const result = await clientsRepository.updateClientDetails(details);
  if (!result.ok || !result.emailChangedFor) return result.ok ? { ok: true } : result;

  const auth = await authRepository.setUserEmail(result.emailChangedFor, details.email);
  if (auth.ok) return { ok: true };
  await clientsRepository.restoreClientEmail(details.clientId, before.email);
  if (auth.reason === "email_taken") return { ok: false, reason: "email_taken" };
  throw new Error("Cambio dell'email di accesso non riuscito.");
}

export const updateClientNote = clientsRepository.updateClientNote;
export const setClientPhase = clientsRepository.setClientPhase;

/** Cambio della coach di riferimento: solo l'admin (ST-05), verso una persona dello staff attiva. */
export async function changeClientCoach(
  user: CurrentUser,
  clientId: string,
  coachId: string,
): Promise<clientsRepository.ClientUpdateResult> {
  if (user.role !== "admin") return { ok: false, reason: "not_allowed" };
  const options = await listCoachOptions();
  if (!options.some((option) => option.id === coachId)) return { ok: false, reason: "invalid" };
  return clientsRepository.changeClientCoach(clientId, coachId);
}

/**
 * Disattiva o riattiva l'account (A-05, S-07): stato di cliente e profilo nello stesso
 * passaggio, poi il blocco in Supabase Auth, che chiude anche le sessioni già aperte.
 */
export async function setClientAccountDisabled(
  user: CurrentUser,
  clientId: string,
  disabled: boolean,
): Promise<{ ok: true } | { ok: false; reason: "not_allowed" }> {
  const result = await clientsRepository.setClientAccountDisabled({
    clientId,
    disabled,
    actorId: user.id,
  });
  if (!result.ok) return result;
  await authRepository.setUserBanned(result.userId, disabled);
  return { ok: true };
}

/** Coach di riferimento del cliente che chiede, per "Chiedi alla coach" (V-03). */
export async function getMyCoachContact(): Promise<{
  firstName: string;
  name: string;
  phone: string | null;
} | null> {
  const coach = await clientsRepository.getMyCoachContact();
  if (!coach) return null;
  return {
    firstName: coach.firstName,
    name: fullName(coach.firstName, coach.lastName),
    phone: coach.phone,
  };
}
