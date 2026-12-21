import "server-only";

import { NOTIFICATIONS_LIST_SIZE, ROLE_AREA, type NotificationType } from "@/lib/constants";
import { notificationHref } from "@/lib/notifications";
import * as notificationsRepository from "@/server/repositories/notifications.repository";
import type { CurrentUser } from "@/server/services/auth.service";

/**
 * Unico servizio applicativo delle notifiche (NT-01). Le notifiche nascono nel database
 * (private.notify, chiamata dai trigger) e l'app le legge solo da qui: un nuovo canale, come
 * le push o le email, si aggiunge in questo file senza toccare il resto.
 * Il testo contiene solo il tipo di evento e il link, mai il contenuto (NT-03).
 */

export type AppNotification = {
  id: string;
  type: NotificationType;
  href: string;
  createdAt: string;
  read: boolean;
};

export type NotificationList = { items: AppNotification[]; unread: number };

export async function getNotifications(user: CurrentUser): Promise<NotificationList> {
  const [rows, unread] = await Promise.all([
    notificationsRepository.listNotifications(NOTIFICATIONS_LIST_SIZE),
    notificationsRepository.countUnread(),
  ]);
  const area = ROLE_AREA[user.role];
  return {
    items: rows.flatMap((row) => {
      const href = notificationHref(area, row.link);
      return href
        ? [
            {
              id: row.id,
              type: row.type,
              href,
              createdAt: row.createdAt,
              read: row.readAt !== null,
            },
          ]
        : [];
    }),
    unread,
  };
}

export const markNotificationsRead = notificationsRepository.markRead;
