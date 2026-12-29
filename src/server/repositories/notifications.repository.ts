import "server-only";

import type { NotificationPreference, NotificationType, Role } from "@/lib/constants";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Notifiche (NT-01, NT-03): le crea il database con dei trigger; qui si leggono, con la RLS
 * (ognuno solo le proprie), e si segnano come lette.
 */

export type NotificationRow = {
  id: string;
  type: NotificationType;
  link: string;
  readAt: string | null;
  createdAt: string;
};

export async function listNotifications(limit: number): Promise<NotificationRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Lettura delle notifiche non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    link: row.link,
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
}

export async function countUnread(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) throw new Error(`Conteggio delle notifiche non riuscito: ${error.message}`);
  return count ?? 0;
}

/** Le notifiche indicate, o tutte con null. */
export async function markRead(ids: string[] | null): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("mark_notifications_read", ids ? { p_ids: ids } : {});
  if (error) throw new Error(`Notifiche non segnate come lette: ${error.message}`);
}

/**
 * Nome del modulo citato dalle notifiche "nuovo video" (link video/guarda/<video>) e
 * "modulo sbloccato" (link video/<modulo>). Con la RLS di chi legge, o con la secret key per
 * le push. Chiave: l'id del video o del modulo.
 */
export async function moduleTitlesForLinks(
  ids: { videoIds: string[]; moduleIds: string[] },
  options: { asAdmin?: boolean } = {},
): Promise<Map<string, string>> {
  const titles = new Map<string, string>();
  if (!ids.videoIds.length && !ids.moduleIds.length) return titles;
  const supabase = options.asAdmin
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const [videos, modules] = await Promise.all([
    ids.videoIds.length
      ? supabase.from("videos").select("id, modules (title)").in("id", ids.videoIds)
      : Promise.resolve({ data: [], error: null }),
    ids.moduleIds.length
      ? supabase.from("modules").select("id, title").in("id", ids.moduleIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (videos.error) throw new Error(`Lettura dei video non riuscita: ${videos.error.message}`);
  if (modules.error) throw new Error(`Lettura dei moduli non riuscita: ${modules.error.message}`);
  for (const video of videos.data ?? []) {
    if (video.modules?.title) titles.set(video.id, video.modules.title);
  }
  for (const row of modules.data ?? []) titles.set(row.id, row.title);
  return titles;
}

// ---------------------------------------------------------------------------
// Notifiche push (NT-02): un'iscrizione per dispositivo.
// ---------------------------------------------------------------------------

export type PushSubscriptionInput = { endpoint: string; p256dh: string; auth: string };

export async function savePushSubscription(
  input: PushSubscriptionInput & { deviceName: string },
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: input.endpoint,
    p_p256dh: input.p256dh,
    p_auth: input.auth,
    p_device_name: input.deviceName,
  });
  if (error) {
    if (error.code === "42501" || error.code === "23514") return false;
    throw new Error(`Attivazione delle notifiche push non riuscita: ${error.message}`);
  }
  return true;
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_push_subscription", { p_endpoint: endpoint });
  if (error) throw new Error(`Disattivazione delle notifiche push non riuscita: ${error.message}`);
}

export type PushDevice = PushSubscriptionInput & { deviceName: string; createdAt: string };

/** Questo dispositivo (endpoint), se ha le push attive per l'utente collegato. */
export async function getPushDevice(endpoint: string): Promise<PushDevice | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, device_name, created_at")
    .eq("endpoint", endpoint)
    .maybeSingle();
  if (error) throw new Error(`Lettura delle notifiche push non riuscita: ${error.message}`);
  return data
    ? {
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        deviceName: data.device_name,
        createdAt: data.created_at,
      }
    : null;
}

export type NotificationPreferences = Record<NotificationPreference, boolean>;

/** Interruttori delle push dell'utente collegato; senza riga sono tutti accesi. */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notification_preferences")
    .select("chat_messages, mentions_comments, new_videos, unlocked_modules")
    .maybeSingle();
  if (error) throw new Error(`Lettura delle preferenze non riuscita: ${error.message}`);
  return {
    chat_messages: data?.chat_messages ?? true,
    mentions_comments: data?.mentions_comments ?? true,
    new_videos: data?.new_videos ?? true,
    unlocked_modules: data?.unlocked_modules ?? true,
  };
}

/** Salva gli interruttori; false se l'account non può (non attivo). */
export async function saveNotificationPreferences(
  userId: string,
  preferences: NotificationPreferences,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: userId, ...preferences, updated_at: new Date().toISOString() });
  if (error) {
    if (error.code === "42501") return false;
    throw new Error(`Salvataggio delle preferenze non riuscito: ${error.message}`);
  }
  return true;
}

export type PendingPush = {
  notificationId: string;
  type: NotificationType;
  link: string;
  role: Role;
  subscription: PushSubscriptionInput;
};

/** Push da inviare: le notifiche si segnano come inviate subito (secret key). */
export async function claimPendingPush(limit: number): Promise<PendingPush[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("claim_pending_push", { p_limit: limit });
  if (error) throw new Error(`Lettura delle push da inviare non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    notificationId: row.notification_id,
    type: row.type,
    link: row.link,
    role: row.role,
    subscription: { endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth },
  }));
}

/** Dispositivi che il servizio push dà per scaduti o inesistenti (secret key). */
export async function deleteExpiredPushSubscriptions(endpoints: string[]): Promise<void> {
  if (!endpoints.length) return;
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("push_subscriptions").delete().in("endpoint", endpoints);
  if (error) throw new Error(`Pulizia dei dispositivi push non riuscita: ${error.message}`);
}
