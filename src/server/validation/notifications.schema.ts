import { z } from "zod";

import { NOTIFICATION_PREFERENCES, PUSH_DEVICE_NAME_MAX } from "@/lib/constants";

/** Notifiche da segnare come lette: le indicate, o tutte con null. */
export const markNotificationsReadSchema = z.array(z.uuid()).min(1).max(50).nullable();

/** Iscrizione Web Push del dispositivo (PushSubscription.toJSON() del browser). */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});

/** Iscrizione con il nome leggibile del dispositivo. */
export const pushDeviceSchema = z.object({
  subscription: pushSubscriptionSchema,
  deviceName: z.string().trim().max(PUSH_DEVICE_NAME_MAX),
});

/** I quattro interruttori del Profilo, tutti obbligatori. */
export const notificationPreferencesSchema = z.object(
  Object.fromEntries(NOTIFICATION_PREFERENCES.map((key) => [key, z.boolean()])) as Record<
    (typeof NOTIFICATION_PREFERENCES)[number],
    z.ZodBoolean
  >,
);

export const pushEndpointSchema = z.url({ protocol: /^https$/ }).max(1000);
