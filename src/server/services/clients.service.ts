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
import {
  type ClientAccountStatus,
  type ClientJourney,
  type ClientPhase,
  CLIENT_PHASE_LABELS,
  type Role,
} from "@/lib/constants";
import * as authRepository from "@/server/repositories/auth.repository";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as clientsRepository from "@/server/repositories/clients.repository";
import * as profilesRepository from "@/server/repositories/profiles.repository";
import type { CurrentUser } from "@/server/services/auth.service";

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
};

export type ClientList = {
  rows: ClientListItem[];
  counts: Record<ClientJourney | "all", number>;
  /** Clienti in totale, prima dei filtri: distingue "nessun cliente" da "nessun risultato". */
  total: number;
};

export async function listClients(filters: ClientFilters): Promise<ClientList> {
  const rows = await clientsRepository.listClients();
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
    };
  });

  return { ...filterClients(items, filters), total: items.length };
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

// ---------------------------------------------------------------------------
// Scheda cliente (A-03…A-05)
// ---------------------------------------------------------------------------

export type ClientHistoryItem = {
  id: string;
  title: string;
  at: string;
  /** Nome di chi ha agito, o "Automatico". */
  author: string;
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

const FIELD_LABELS: Record<string, string> = {
  first_name: "nome",
  last_name: "cognome",
  phone: "cellulare",
  email: "email",
  birth_date: "data di nascita",
};

function phaseLabel(value: unknown): string {
  return typeof value === "string" && value in CLIENT_PHASE_LABELS
    ? CLIENT_PHASE_LABELS[value as ClientPhase]
    : "—";
}

function eventTitle(event: clientsRepository.ClientEventRow, names: Map<string, string>): string {
  const details = event.details;
  switch (event.type) {
    case "created":
      return "Cliente creato";
    case "invite_sent":
      return details.purpose === "password"
        ? "Nuovo link su WhatsApp per entrare"
        : "Invito su WhatsApp → In attesa di attivazione";
    case "activated":
      return "Attivazione dell'account";
    case "phase_changed":
      return details.from
        ? `Fase: ${phaseLabel(details.from)} → ${phaseLabel(details.to)}`
        : `Fase: ${phaseLabel(details.to)}`;
    case "coach_changed":
      return `Coach di riferimento: ${names.get(String(details.to)) ?? "—"}`;
    case "details_updated": {
      const fields = Array.isArray(details.fields) ? details.fields : [];
      const labels = fields.map((field) => FIELD_LABELS[String(field)] ?? String(field));
      return labels.length ? `Dati modificati: ${labels.join(", ")}` : "Dati modificati";
    }
    case "note_updated":
      return "Nota interna aggiornata";
    case "account_disabled":
      return "Account disattivato";
    case "account_enabled":
      return "Account riattivato";
    case "password_reset":
      return "Nuova password scelta dal link";
    case "module_unlocked":
      return "Modulo sbloccato";
    case "module_locked":
      return "Modulo bloccato";
  }
}

function eventAuthor(event: clientsRepository.ClientEventRow): string {
  if (!event.actor) {
    return event.type === "phase_changed" && !event.details.from
      ? "Automatico, al primo accesso"
      : "Automatico";
  }
  return fullName(event.actor.first_name, event.actor.last_name) || "Senza nome";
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
          name: fullName(row.coach.first_name, row.coach.last_name) || "Senza nome",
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
      title: eventTitle(event, names),
      at: event.created_at,
      author: eventAuthor(event),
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
