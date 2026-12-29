import "server-only";

import { getTranslations } from "next-intl/server";
import { after } from "next/server";
import { WebPushError, sendNotification, setVapidDetails } from "web-push";

import { enumKey } from "@/i18n/keys";
import { DEFAULT_LOCALE } from "@/i18n/config";
import {
  NOTIFICATIONS_LIST_SIZE,
  ROLE_AREA,
  ROLE_HOME,
  type NotificationType,
} from "@/lib/constants";
import { notificationHref, notificationSubjectId } from "@/lib/notifications";
import * as notificationsRepository from "@/server/repositories/notifications.repository";
import type { CurrentUser } from "@/server/services/auth.service";
import { getAppName } from "@/server/services/settings.service";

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
  /** Nome del modulo per "nuovo video" e "modulo sbloccato", se ancora visibile. */
  subject: string | null;
};

export type NotificationList = { items: AppNotification[]; unread: number };

export async function getNotifications(user: CurrentUser): Promise<NotificationList> {
  const [rows, unread] = await Promise.all([
    notificationsRepository.listNotifications(NOTIFICATIONS_LIST_SIZE),
    notificationsRepository.countUnread(),
  ]);
  const area = ROLE_AREA[user.role];
  const subjects = await subjectTitles(rows);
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
              subject: subjectOf(subjects, row),
            },
          ]
        : [];
    }),
    unread,
  };
}

export const markNotificationsRead = notificationsRepository.markRead;

type Linked = { type: NotificationType; link: string };

/** Nomi dei moduli citati dalle notifiche, letti in una volta sola. */
async function subjectTitles(rows: Linked[], options: { asAdmin?: boolean } = {}) {
  const videoIds = new Set<string>();
  const moduleIds = new Set<string>();
  for (const row of rows) {
    const id = notificationSubjectId(row.type, row.link);
    if (!id) continue;
    (row.type === "new_video" ? videoIds : moduleIds).add(id);
  }
  return notificationsRepository.moduleTitlesForLinks(
    { videoIds: [...videoIds], moduleIds: [...moduleIds] },
    options,
  );
}

function subjectOf(titles: Map<string, string>, row: Linked): string | null {
  const id = notificationSubjectId(row.type, row.link);
  return id ? (titles.get(id) ?? null) : null;
}

// ---------------------------------------------------------------------------
// Notifiche push (NT-02, NT-03): stesso testo della campanella, mai il contenuto.
// ---------------------------------------------------------------------------

/** Chiave pubblica VAPID per il browser; null se le push non sono configurate. */
export function getPushPublicKey(): string | null {
  // Senza prefisso NEXT_PUBLIC_: si legge a ogni richiesta e arriva al browser come prop,
  // così basta impostarla nell'ambiente del server, senza una nuova build.
  return process.env.VAPID_PUBLIC_KEY || null;
}

let vapidReady = false;

function configureVapid(): boolean {
  if (vapidReady) return true;
  const publicKey = getPushPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  setVapidDetails(subject, publicKey, privateKey);
  vapidReady = true;
  return true;
}

export const savePushSubscription = notificationsRepository.savePushSubscription;
export const deletePushSubscription = notificationsRepository.deletePushSubscription;
export const getNotificationPreferences = notificationsRepository.getNotificationPreferences;
export type { NotificationPreferences } from "@/server/repositories/notifications.repository";

export function saveNotificationPreferences(
  user: CurrentUser,
  preferences: notificationsRepository.NotificationPreferences,
) {
  return notificationsRepository.saveNotificationPreferences(user.id, preferences);
}

export type PushDeviceStatus = { deviceName: string; since: string };

/** Stato delle push su questo dispositivo (endpoint), per il Profilo. */
export async function getPushDeviceStatus(endpoint: string): Promise<PushDeviceStatus | null> {
  const device = await notificationsRepository.getPushDevice(endpoint);
  return device ? { deviceName: device.deviceName, since: device.createdAt } : null;
}

/** Il servizio push risponde così quando il dispositivo non esiste più. */
const GONE_STATUSES = new Set([404, 410]);
/** Le push restano in coda al servizio per un giorno al massimo. */
const PUSH_TTL_SECONDS = 24 * 60 * 60;

/**
 * Invia le push delle notifiche nuove (NT-01): le chiamano le Server Actions che possono
 * crearne, dopo la risposta. Ogni notifica si invia una volta sola; i dispositivi che non
 * esistono più si tolgono. Senza chiavi VAPID non fa niente.
 */
export async function deliverPendingPush(): Promise<void> {
  if (!configureVapid()) return;
  const pending = await notificationsRepository.claimPendingPush(200);
  if (!pending.length) return;

  const [appName, t, titles] = await Promise.all([
    getAppName(),
    getTranslations({ locale: DEFAULT_LOCALE, namespace: "notifications" }),
    subjectTitles(pending, { asAdmin: true }),
  ]);

  const gone: string[] = [];
  await Promise.all(
    pending.map(async (push) => {
      const href = notificationHref(ROLE_AREA[push.role], push.link);
      if (!href) return;
      const subject = subjectOf(titles, push);
      const payload = JSON.stringify({
        title: appName,
        body:
          subject && (push.type === "new_video" || push.type === "module_unlocked")
            ? t(`typeWithModule.${enumKey(push.type)}`, { module: subject })
            : t(`type.${enumKey(push.type)}`),
        url: href,
        tag: push.notificationId,
      });
      try {
        await sendNotification(
          {
            endpoint: push.subscription.endpoint,
            keys: { p256dh: push.subscription.p256dh, auth: push.subscription.auth },
          },
          payload,
          { TTL: PUSH_TTL_SECONDS, urgency: "normal" },
        );
      } catch (error) {
        if (error instanceof WebPushError && GONE_STATUSES.has(error.statusCode)) {
          gone.push(push.subscription.endpoint);
        } else {
          console.error("Invio della notifica push non riuscito", error);
        }
      }
    }),
  );
  await notificationsRepository.deleteExpiredPushSubscriptions(gone);
}

/**
 * Notifica di prova subito dopo l'attivazione: arriva solo a questo dispositivo e conferma
 * che le push funzionano. False se il dispositivo non è dell'utente o l'invio non riesce.
 */
export async function sendTestPush(user: CurrentUser, endpoint: string): Promise<boolean> {
  if (!configureVapid()) return false;
  const device = await notificationsRepository.getPushDevice(endpoint);
  if (!device) return false;
  const appName = await getAppName();
  const t = await getTranslations({ locale: DEFAULT_LOCALE });
  try {
    await sendNotification(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify({
        title: appName,
        body: t("pushPrompt.testNotification"),
        url: ROLE_HOME[user.role],
        tag: "prova",
      }),
      { TTL: PUSH_TTL_SECONDS, urgency: "normal" },
    );
    return true;
  } catch (error) {
    console.error("Invio della notifica di prova non riuscito", error);
    return false;
  }
}

/**
 * Programma l'invio delle push dopo la risposta, così chi scrive non aspetta il servizio push.
 * Va chiamata dalle Server Actions che possono creare notifiche.
 */
export function schedulePushDelivery(): void {
  after(async () => {
    try {
      await deliverPendingPush();
    } catch (error) {
      console.error("Invio delle notifiche push non riuscito", error);
    }
  });
}
