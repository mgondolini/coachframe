import { z } from "zod";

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

export const pushEndpointSchema = z.url({ protocol: /^https$/ }).max(1000);
