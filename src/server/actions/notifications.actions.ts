"use server";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as notificationsService from "@/server/services/notifications.service";
import { markNotificationsReadSchema } from "@/server/validation/notifications.schema";

/** Campanella: notifiche e numero delle non lette, ricaricate quando ne arriva una. */
export async function loadNotificationsAction(): Promise<
  ActionResult<notificationsService.NotificationList>
> {
  const user = await requireUser(ROLES);
  return ok(await notificationsService.getNotifications(user));
}

/** Segna come lette le notifiche indicate, o tutte con null. */
export async function markNotificationsReadAction(ids: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = markNotificationsReadSchema.safeParse(ids);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  await notificationsService.markNotificationsRead(parsed.data);
  return ok();
}
