"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as clientsService from "@/server/services/clients.service";
import * as invitesService from "@/server/services/invites.service";
import {
  clientAccountSchema,
  clientCoachSchema,
  clientDetailsSchema,
  clientIdSchema,
  clientNoteSchema,
  clientPhaseSchema,
  newClientSchema,
} from "@/server/validation/clients.schema";

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/**
 * "Invita cliente" (A-02, N-01): crea il cliente e prepara subito il link di invito.
 * Se il cliente è salvato ma il link non si crea, whatsAppUrl è null: si rimanda dalla lista.
 */
export async function createClientAndInviteAction(
  input: unknown,
): Promise<ActionResult<{ firstName: string; whatsAppUrl: string | null }>> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = newClientSchema.safeParse(input);
  if (!parsed.success) return fail("Controlla i campi evidenziati e riprova.");

  const created = await clientsService.createClient(user, parsed.data);
  if (!created.ok) {
    return fail(
      created.reason === "phone_taken"
        ? "Esiste già un cliente con questo cellulare."
        : "Scegli una coach di riferimento valida.",
    );
  }

  const invite = await invitesService.sendInvite(created.id, siteUrl());
  revalidatePath("/admin/clienti");
  return ok({
    firstName: parsed.data.firstName,
    whatsAppUrl: invite.ok ? invite.whatsAppUrl : null,
  });
}

/** "Invia invito su WhatsApp" (N-01, N-02): nuovo link e link wa.me da aprire. */
export async function sendInviteAction(
  clientId: unknown,
): Promise<ActionResult<{ whatsAppUrl: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = clientIdSchema.safeParse(clientId);
  if (!parsed.success) return fail("Cliente non trovato.");

  const result = await invitesService.sendInvite(parsed.data, siteUrl());
  if (!result.ok) {
    return fail(
      result.reason === "not_found"
        ? "Cliente non trovato."
        : "L'account è disattivato: riattivalo prima di mandare un nuovo link.",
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

const NOT_ALLOWED = "Questa modifica non è possibile per questo cliente. Aggiorna la pagina.";

/** "Modifica" nei Dati del cliente. */
export async function updateClientDetailsAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientDetailsSchema.safeParse(input);
  if (!parsed.success) return fail("Controlla i campi evidenziati e riprova.");

  const result = await clientsService.updateClientDetails(parsed.data);
  if (!result.ok) {
    switch (result.reason) {
      case "phone_taken":
        return fail("Esiste già un cliente con questo cellulare.");
      case "email_taken":
        return fail("Questa email è già usata da un altro account.");
      case "not_found":
        return fail("Cliente non trovato.");
      default:
        return fail("Controlla i campi e riprova.");
    }
  }
  refreshClient(parsed.data.clientId);
  return ok();
}

/** Nota interna sul pacchetto: la vedono solo le coach. */
export async function updateClientNoteAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientNoteSchema.safeParse(input);
  if (!parsed.success) return fail("La nota è troppo lunga.");

  const result = await clientsService.updateClientNote(parsed.data.clientId, parsed.data.note);
  if (!result.ok) return fail("Cliente non trovato.");
  refreshClient(parsed.data.clientId);
  return ok();
}

/** "Cambia coach": solo l'admin (ST-05). */
export async function changeClientCoachAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = clientCoachSchema.safeParse(input);
  if (!parsed.success) return fail("Scegli una coach.");

  const result = await clientsService.changeClientCoach(
    user,
    parsed.data.clientId,
    parsed.data.coachId,
  );
  if (!result.ok) {
    return fail(
      result.reason === "not_allowed"
        ? "La coach di riferimento la cambia solo l'admin."
        : "Scegli una coach del team attiva.",
    );
  }
  refreshClient(parsed.data.clientId);
  return ok();
}

/** "Metti in pausa", "Riprendi", "Concludi percorso". */
export async function setClientPhaseAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = clientPhaseSchema.safeParse(input);
  if (!parsed.success) return fail("Fase non valida.");

  const result = await clientsService.setClientPhase(parsed.data.clientId, parsed.data.phase);
  if (!result.ok) return fail(NOT_ALLOWED);
  refreshClient(parsed.data.clientId);
  return ok();
}

/** "Disattiva account" e "Riattiva account" (S-07). */
export async function setClientAccountAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = clientAccountSchema.safeParse(input);
  if (!parsed.success) return fail("Richiesta non valida.");

  const result = await clientsService.setClientAccountDisabled(
    user,
    parsed.data.clientId,
    parsed.data.disabled,
  );
  if (!result.ok) return fail(NOT_ALLOWED);
  refreshClient(parsed.data.clientId);
  return ok();
}
