"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import type { TopicWriteResult } from "@/server/repositories/topics.repository";
import { requireUser } from "@/server/services/auth.service";
import * as topicsService from "@/server/services/topics.service";
import {
  reorderTopicsSchema,
  topicArchivedSchema,
  topicSchema,
  updateTopicSchema,
} from "@/server/validation/topics.schema";

function topicFailure(reason: Extract<TopicWriteResult, { ok: false }>["reason"]) {
  switch (reason) {
    case "name_taken":
      return fail("topics.errors.nameTaken");
    case "not_found":
      return fail("topics.errors.notFound");
    case "stale":
      return fail("topics.errors.reorderStale");
    default:
      return fail("topics.errors.notAllowed");
  }
}

/** I temi si vedono nei filtri della bacheca, nei post e nel team. */
function revalidateTopics() {
  revalidatePath("/admin/temi");
  revalidatePath("/admin/bacheca");
  revalidatePath("/app/bacheca");
  revalidatePath("/admin/team");
}

/** "Aggiungi tema" (A-12). */
export async function createTopicAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = topicSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await topicsService.createTopic(parsed.data);
  if (!result.ok) return topicFailure(result.reason);
  revalidateTopics();
  return ok();
}

/** "Modifica tema": nome e colore (A-12). */
export async function updateTopicAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = updateTopicSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const { topicId, ...values } = parsed.data;
  const result = await topicsService.updateTopic(topicId, values);
  if (!result.ok) return topicFailure(result.reason);
  revalidateTopics();
  return ok();
}

/** Archivia o ripristina (A-12): i post che hanno il tema restano filtrabili. */
export async function setTopicArchivedAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = topicArchivedSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await topicsService.setTopicArchived(parsed.data.topicId, parsed.data.archived);
  if (!result.ok) return topicFailure(result.reason);
  revalidateTopics();
  return ok();
}

/** Trascinamento (A-11): l'ordine dei temi è l'ordine dei filtri. */
export async function reorderTopicsAction(ids: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = reorderTopicsSchema.safeParse(ids);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await topicsService.reorderTopics(parsed.data);
  if (!result.ok) return topicFailure(result.reason);
  revalidateTopics();
  return ok();
}
