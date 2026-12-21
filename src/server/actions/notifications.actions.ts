"use server";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as notificationsService from "@/server/services/notifications.service";
import {
  markNotificationsReadSchema,
  pushEndpointSchema,
  pushSubscriptionSchema,
} from "@/server/validation/notifications.schema";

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

/** "Notifiche su questo dispositivo" (NT-02): salva l'iscrizione del browser. */
export async function savePushSubscriptionAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = pushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const saved = await notificationsService.savePushSubscription({
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  });
  return saved ? ok() : fail("common.errors.invalidRequest");
}

/** Spegne le push su questo dispositivo. */
export async function deletePushSubscriptionAction(endpoint: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  await notificationsService.deletePushSubscription(parsed.data);
  return ok();
}

/** Vero se questo dispositivo ha le push attive per l'account collegato. */
export async function pushStatusAction(endpoint: unknown): Promise<ActionResult<boolean>> {
  await requireUser(ROLES);
  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await notificationsService.hasPushSubscription(parsed.data));
}
