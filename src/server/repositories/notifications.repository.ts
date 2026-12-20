import "server-only";

import type { NotificationType } from "@/lib/constants";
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
