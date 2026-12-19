"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as clientsService from "@/server/services/clients.service";
import * as invitesService from "@/server/services/invites.service";
import { clientIdSchema, newClientSchema } from "@/server/validation/clients.schema";

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/** "Invita cliente" (A-02): crea il cliente. L'invito su WhatsApp è il passo successivo. */
export async function createClientAction(
  input: unknown,
): Promise<ActionResult<{ id: string; firstName: string }>> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = newClientSchema.safeParse(input);
  if (!parsed.success) return fail("Controlla i campi evidenziati e riprova.");

  const result = await clientsService.createClient(user, parsed.data);
  if (!result.ok) {
    return fail(
      result.reason === "phone_taken"
        ? "Esiste già un cliente con questo cellulare."
        : "Scegli una coach di riferimento valida.",
    );
  }

  revalidatePath("/admin/clienti");
  return ok({ id: result.id, firstName: parsed.data.firstName });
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
        : "Questo cliente ha già un account: non serve un nuovo invito.",
    );
  }

  revalidatePath("/admin/clienti");
  return ok({ whatsAppUrl: result.whatsAppUrl });
}
