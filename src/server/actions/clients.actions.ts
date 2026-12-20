"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as clientsService from "@/server/services/clients.service";
import * as coachesService from "@/server/services/coaches.service";
import * as invitesService from "@/server/services/invites.service";
import {
  addClientSchema,
  clientAccountSchema,
  clientCoachSchema,
  removeClientCoachSchema,
  clientDetailsSchema,
  clientIdSchema,
  clientNoteSchema,
  clientPhaseSchema,
} from "@/server/validation/clients.schema";

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function createFailure(reason: "phone_taken" | "email_taken" | "not_allowed") {
  switch (reason) {
    case "phone_taken":
      return fail("clients.errors.phoneTaken");
    case "email_taken":
      return fail("clients.errors.emailTaken");
    default:
      return fail("clients.errors.notAllowed");
  }
}

/** "Aggiungi" (A-02): cliente "Da invitare", seguito da chi lo crea. */
export async function createClientAction(
  input: unknown,
): Promise<ActionResult<{ firstName: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = addClientSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");

  const created = await clientsService.createClient(parsed.data);
  if (!created.ok) return createFailure(created.reason);

  revalidatePath("/admin/clienti");
  return ok({ firstName: parsed.data.firstName });
}

/**
 * "Aggiungi e invita" (A-02, N-01): crea il cliente con il link di invito, nella stessa
 * transazione, e restituisce il link wa.me da aprire e quello da copiare.
 */
export async function createClientAndInviteAction(
  input: unknown,
): Promise<ActionResult<{ firstName: string; whatsAppUrl: string; inviteUrl: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = addClientSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");

  const created = await invitesService.createClientAndInvite(parsed.data, siteUrl());
  if (!created.ok) return createFailure(created.reason);

  revalidatePath("/admin/clienti");
  return ok({
    firstName: parsed.data.firstName,
    whatsAppUrl: created.whatsAppUrl,
    inviteUrl: created.inviteUrl,
  });
}

/** "Invia invito su WhatsApp" (N-01, N-02): nuovo link e link wa.me da aprire. */
export async function sendInviteAction(
  clientId: unknown,
): Promise<ActionResult<{ whatsAppUrl: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = clientIdSchema.safeParse(clientId);
  if (!parsed.success) return fail("clients.errors.notFound");

  const result = await invitesService.sendInvite(parsed.data, siteUrl());
  if (!result.ok) {
    return fail(
      result.reason === "not_found" ? "clients.errors.notFound" : "clients.errors.inviteDisabled",
    );
  }

  refreshClient(parsed.data);
  return ok({ whatsAppUrl: result.whatsAppUrl });
}

// ---------------------------------------------------------------------------
// Scheda cliente (A-04, A-05): ogni azione scrive lo storico e aggiorna la pagina.
// ---------------------------------------------------------------------------

function refreshClient(clientId: string) {
  revalidatePath("/admin/clienti");
  revalidatePath(`/admin/clienti/${clientId}`);
}

const NOT_ALLOWED = "clients.errors.notAllowed";

/** "Modifica" nei Dati del cliente. */
export async function updateClientDetailsAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientDetailsSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");

  const result = await clientsService.updateClientDetails(parsed.data);
  if (!result.ok) {
    switch (result.reason) {
      case "phone_taken":
        return fail("clients.errors.phoneTaken");
      case "email_taken":
        return fail("common.errors.emailTaken");
      case "not_found":
        return fail("clients.errors.notFound");
      default:
        return fail("clients.errors.invalidDetails");
    }
  }
  refreshClient(parsed.data.clientId);
  return ok();
}

/** Nota interna sul pacchetto: la vedono solo le coach. */
export async function updateClientNoteAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientNoteSchema.safeParse(input);
  if (!parsed.success) return fail("validation.noteTooLong");

  const result = await clientsService.updateClientNote(parsed.data.clientId, parsed.data.note);
  if (!result.ok) return fail("clients.errors.notFound");
  refreshClient(parsed.data.clientId);
  return ok();
}

function coachFailure(reason: Extract<coachesService.CoachChangeResult, { ok: false }>["reason"]) {
  switch (reason) {
    case "not_allowed":
      return fail("clients.errors.coachAdminOnly");
    case "invalid":
      return fail("clients.errors.coachInactive");
    default:
      return fail("clients.errors.notFound");
  }
}

/** Coach di riferimento per un tema: assegna o cambia. Solo l'admin (ST-05, S-03). */
export async function setClientCoachAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = clientCoachSchema.safeParse(input);
  if (!parsed.success) return fail("clients.errors.coachRequired");

  const result = await coachesService.setClientCoach(user, parsed.data);
  if (!result.ok) return coachFailure(result.reason);
  refreshClient(parsed.data.clientId);
  revalidatePath("/admin/team");
  return ok();
}

/** Toglie il coach di riferimento di un tema. Solo l'admin. */
export async function removeClientCoachAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = removeClientCoachSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");

  const result = await coachesService.removeClientCoach(user, parsed.data);
  if (!result.ok) return coachFailure(result.reason);
  refreshClient(parsed.data.clientId);
  revalidatePath("/admin/team");
  return ok();
}

/** "Metti in pausa", "Riprendi", "Concludi percorso". */
export async function setClientPhaseAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientPhaseSchema.safeParse(input);
  if (!parsed.success) return fail("clients.errors.invalidPhase");

  const result = await clientsService.setClientPhase(parsed.data.clientId, parsed.data.phase);
  if (!result.ok) return fail(NOT_ALLOWED);
  refreshClient(parsed.data.clientId);
  return ok();
}

/** "Disattiva account" e "Riattiva account" (S-07). */
export async function setClientAccountAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = clientAccountSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");

  const result = await clientsService.setClientAccountDisabled(
    user,
    parsed.data.clientId,
    parsed.data.disabled,
  );
  if (!result.ok) return fail(NOT_ALLOWED);
  refreshClient(parsed.data.clientId);
  return ok();
}
