"use server";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as notificationsService from "@/server/services/notifications.service";
import {
  markNotificationsReadSchema,
  notificationPreferencesSchema,
  pushDeviceSchema,
  pushEndpointSchema,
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

/**
 * "Notifiche su questo dispositivo" (NT-02): salva l'iscrizione del browser con il nome
 * leggibile del dispositivo, poi manda la notifica di prova.
 */
export async function savePushSubscriptionAction(
  input: unknown,
): Promise<ActionResult<{ tested: boolean }>> {
  const user = await requireUser(ROLES);
  const parsed = pushDeviceSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const { subscription, deviceName } = parsed.data;
  const saved = await notificationsService.savePushSubscription({
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    deviceName,
  });
  if (!saved) return fail("common.errors.invalidRequest");
  return ok({ tested: await notificationsService.sendTestPush(user, subscription.endpoint) });
}

/** Spegne le push su questo dispositivo. */
export async function deletePushSubscriptionAction(endpoint: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  await notificationsService.deletePushSubscription(parsed.data);
  return ok();
}

/** Stato delle push su questo dispositivo: nome e data di attivazione, o null. */
export async function pushStatusAction(
  endpoint: unknown,
): Promise<ActionResult<notificationsService.PushDeviceStatus | null>> {
  await requireUser(ROLES);
  const parsed = pushEndpointSchema.safeParse(endpoint);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await notificationsService.getPushDeviceStatus(parsed.data));
}

/** Profilo › Notifiche: i quattro interruttori delle push. */
export async function saveNotificationPreferencesAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = notificationPreferencesSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const saved = await notificationsService.saveNotificationPreferences(user, parsed.data);
  return saved ? ok() : fail("common.errors.invalidRequest");
}
