"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { requireUser } from "@/server/services/auth.service";
import * as coachesService from "@/server/services/coaches.service";
import * as teamService from "@/server/services/team.service";
import {
  coachTopicsSchema,
  inviteCoachSchema,
  staffInviteIdSchema,
  staffMemberIdSchema,
  staffStatusSchema,
} from "@/server/validation/team.schema";

/** Il team lo gestisce solo l'admin (A-13). */
const ADMIN_ONLY = ["admin"] as const;

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function refreshTeam() {
  revalidatePath("/admin/team");
}

/** "Invita coach" (A-14): crea l'invito e prepara il link wa.me. */
export async function inviteCoachAction(
  input: unknown,
): Promise<ActionResult<{ firstName: string; whatsAppUrl: string }>> {
  await requireUser(ADMIN_ONLY);
  const parsed = inviteCoachSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");

  const result = await teamService.inviteCoach(parsed.data, siteUrl());
  if (!result.ok) {
    return fail(
      result.reason === "phone_taken" ? "team.errors.phoneTaken" : "team.errors.notAllowed",
    );
  }
  refreshTeam();
  return ok({ firstName: parsed.data.firstName, whatsAppUrl: result.whatsAppUrl });
}

/** "Invia nuovo link" a una coach invitata (N-02). */
export async function resendStaffInviteAction(
  inviteId: unknown,
): Promise<ActionResult<{ whatsAppUrl: string }>> {
  await requireUser(ADMIN_ONLY);
  const parsed = staffInviteIdSchema.safeParse(inviteId);
  if (!parsed.success) return fail("team.errors.inviteNotFound");

  const result = await teamService.resendStaffInvite(parsed.data, siteUrl());
  if (!result.ok) return fail("team.errors.inviteNotFound");
  refreshTeam();
  return ok({ whatsAppUrl: result.whatsAppUrl });
}

/** "Annulla invito": il link non vale più. */
export async function revokeStaffInviteAction(inviteId: unknown): Promise<ActionResult> {
  await requireUser(ADMIN_ONLY);
  const parsed = staffInviteIdSchema.safeParse(inviteId);
  if (!parsed.success) return fail("team.errors.inviteNotFound");

  const result = await teamService.revokeStaffInvite(parsed.data);
  if (!result.ok) return fail("team.errors.inviteNotFound");
  refreshTeam();
  return ok();
}

/** "Disattiva" e "Riattiva" una coach (ST-06, S-07). */
export async function setStaffStatusAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ADMIN_ONLY);
  const parsed = staffStatusSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");

  const result = await teamService.setStaffDisabled(user, parsed.data.userId, parsed.data.disabled);
  if (!result.ok) {
    switch (result.reason) {
      case "has_clients":
        return fail("team.errors.hasClients");
      case "self":
        return fail("team.errors.self");
      case "not_found":
        return fail("team.errors.memberNotFound");
      default:
        return fail("team.errors.notAllowed");
    }
  }
  refreshTeam();
  revalidatePath("/admin/clienti");
  return ok();
}

/** "Elimina" una coach senza clienti di riferimento (A-13, ST-06). */
export async function deleteStaffMemberAction(userId: unknown): Promise<ActionResult> {
  const user = await requireUser(ADMIN_ONLY);
  const parsed = staffMemberIdSchema.safeParse(userId);
  if (!parsed.success) return fail("common.errors.invalidRequest");

  const result = await teamService.deleteStaffMember(user, parsed.data);
  if (!result.ok) {
    switch (result.reason) {
      case "has_clients":
        return fail("team.errors.deleteHasClients");
      case "self":
        return fail("team.errors.deleteSelf");
      case "not_coach":
        return fail("team.errors.deleteNotCoach");
      case "not_found":
        return fail("team.errors.memberNotFound");
      default:
        return fail("team.errors.notAllowed");
    }
  }
  refreshTeam();
  revalidatePath("/admin/clienti");
  return ok();
}

/** "Temi seguiti" di un coach (A-13): solo l'admin. */
export async function setCoachTopicsAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ADMIN_ONLY);
  const parsed = coachTopicsSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");

  const result = await coachesService.setCoachTopics(
    user,
    parsed.data.coachId,
    parsed.data.topicIds,
  );
  if (!result.ok) {
    return fail(
      result.reason === "not_allowed" ? "team.errors.notAllowed" : "team.topics.errors.notFound",
    );
  }
  refreshTeam();
  return ok();
}
