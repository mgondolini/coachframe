"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as modulesService from "@/server/services/modules.service";
import {
  createModuleSchema,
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
