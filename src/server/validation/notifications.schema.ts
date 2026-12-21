import { z } from "zod";

/** Notifiche da segnare come lette: le indicate, o tutte con null. */
export const markNotificationsReadSchema = z.array(z.uuid()).min(1).max(50).nullable();
