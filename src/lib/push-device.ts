"use client";

import {
  detectPlatform,
  isInstalled,
  isPushSupportedHere,
  notifyInstallStateChange,
  readBrowserEnv,
} from "@/lib/install-state";
import {
  deletePushSubscriptionAction,
  savePushSubscriptionAction,
} from "@/server/actions/notifications.actions";

/**
 * Notifiche push su questo dispositivo (NT-02): service worker, permesso del browser e
 * iscrizione salvata sul server.
 */

export const SERVICE_WORKER_URL = "/sw.js";

/** Vero se il browser può ricevere notifiche push. */
export const isPushSupported = isPushSupportedHere;

/** iPhone o iPad, anche con Safari che si presenta come Mac. */
export function isAppleMobile(): boolean {
  const env = readBrowserEnv();
  return env ? detectPlatform(env) === "ios" : false;
}

/** Vero se l'app è aperta dalla schermata Home (installata). */
export function isStandalone(): boolean {
  const env = readBrowserEnv();
  return env ? isInstalled(env) : false;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  return navigator.serviceWorker.ready;
}

/** Iscrizione push del dispositivo, se c'è. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export type EnableResult = "enabled" | "denied" | "failed";

/**
 * Chiede il permesso (solo dopo un tocco della persona), iscrive il dispositivo e lo salva
 * con il suo nome leggibile; il server manda poi la notifica di prova.
 */
export async function enablePush(publicKey: string, deviceName: string): Promise<EnableResult> {
  const permission = await Notification.requestPermission();
  notifyInstallStateChange();
  if (permission !== "granted") return "denied";
  try {
    const reg = await registration();
    const subscription =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(publicKey),
      }));
    const result = await savePushSubscriptionAction({
      subscription: subscription.toJSON(),
      deviceName,
    });
    return result.ok ? "enabled" : "failed";
  } catch {
    return "failed";
  }
}

/** Spegne le push su questo dispositivo, per l'account collegato. */
export async function disablePush(): Promise<boolean> {
  const subscription = await currentSubscription();
  if (!subscription) return true;
  const result = await deletePushSubscriptionAction(subscription.endpoint);
  await subscription.unsubscribe().catch(() => false);
  return result.ok;
}

/** Prima di uscire dall'account: il dispositivo smette di ricevere le sue notifiche. */
export async function forgetPushDevice(): Promise<void> {
  try {
    await disablePush();
  } catch {
    // Uscire conta più che pulire: il server toglie comunque i dispositivi scaduti.
  }
}
