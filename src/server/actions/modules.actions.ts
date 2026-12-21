"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as modulesService from "@/server/services/modules.service";
import * as notificationsService from "@/server/services/notifications.service";
import { clientIdSchema } from "@/server/validation/clients.schema";
import {
  createModuleSchema,
  moduleAccessSchema,
  moduleIdSchema,
  reorderModulesSchema,
  updateModuleSchema,
} from "@/server/validation/modules.schema";

type Failure = Awaited<ReturnType<typeof modulesService.deleteModule>> & { ok: false };

function moduleFailure(reason: Failure["reason"]) {
  switch (reason) {
    case "not_found":
      return fail("videos.errors.moduleNotFound");
    case "not_empty":
      return fail("videos.errors.moduleNotEmpty");
    case "too_deep":
      return fail("videos.errors.tooDeep");
    case "stale":
      return fail("videos.errors.reorderStale");
    case "topic_unavailable":
      return fail("videos.errors.topicUnavailable");
    default:
      return fail("videos.errors.notAllowed");
  }
}

/** "Nuovo modulo" e "Nuovo sottomodulo" (A-09). */
export async function createModuleAction(
  input: unknown,
): Promise<ActionResult<{ id: string; title: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = createModuleSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await modulesService.createModule(parsed.data);
  if (!result.ok) return moduleFailure(result.reason);
  revalidatePath("/admin/video");
  return ok({ id: result.id, title: parsed.data.title });
}

/** "Modifica modulo" (A-09). */
export async function updateModuleAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = updateModuleSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await modulesService.updateModule(parsed.data);
  if (!result.ok) return moduleFailure(result.reason);
  revalidatePath("/admin/video");
  return ok();
}

/** "Elimina modulo": solo se è vuoto (A-09). */
export async function deleteModuleAction(moduleId: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = moduleIdSchema.safeParse(moduleId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await modulesService.deleteModule(parsed.data);
  if (!result.ok) return moduleFailure(result.reason);
  revalidatePath("/admin/video");
  return ok();
}

/** Trascinamento nell'albero (A-08): nuovo ordine dei moduli dello stesso livello. */
export async function reorderModulesAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = reorderModulesSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await modulesService.reorderModules(parsed.data.parentId, parsed.data.ids);
  if (!result.ok) return moduleFailure(result.reason);
  revalidatePath("/admin/video");
  return ok();
}

type AccessFailure = modulesService.ModuleAccessOutcome & { ok: false };

function accessFailure(reason: AccessFailure["reason"]) {
  switch (reason) {
    case "not_found":
      return fail("clients.errors.moduleNotFound");
    case "not_switchable":
      return fail("clients.errors.moduleNotSwitchable");
    default:
      return fail("videos.errors.notAllowed");
  }
}

function revalidateClient(clientId: string) {
  revalidatePath("/admin/clienti");
  revalidatePath(`/admin/clienti/${clientId}`);
  revalidatePath(`/admin/clienti/${clientId}/moduli`);
}

/** Interruttore Sbloccato/Bloccato (A-06): va nello storico; bloccare non cancella l'avanzamento. */
export async function setModuleAccessAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = moduleAccessSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await modulesService.setModuleAccess(parsed.data);
  if (!result.ok) return accessFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidateClient(parsed.data.clientId);
  return ok();
}

/** "Sblocca tutti" (A-06): una riga di storico per ogni modulo sbloccato. */
export async function unlockAllModulesAction(
  clientId: unknown,
): Promise<ActionResult<{ changed: number }>> {
  await requireUser(STAFF_ROLES);
  const parsed = clientIdSchema.safeParse(clientId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await modulesService.unlockAllModules(parsed.data);
  if (!result.ok) return accessFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidateClient(parsed.data);
  return ok({ changed: result.changed });
}
