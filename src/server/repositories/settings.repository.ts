import "server-only";

import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type AppSettingsRow = Tables<"app_settings">;

const LOGO_BUCKET = "branding";

/** L'unica riga di app_settings, leggibile anche da chi non è loggato. */
export async function getAppSettings(): Promise<AppSettingsRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("app_settings").select("*").maybeSingle();
  if (error) throw new Error(`Lettura delle impostazioni non riuscita: ${error.message}`);
  return data;
}

/** Nome e logo (A-15): la RLS lo permette solo all'admin. */
export async function updateAppSettings(changes: {
  app_name: string;
  logo_path: string | null;
}): Promise<{ ok: boolean }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("app_settings")
    .update(changes)
    .eq("singleton", true)
    .select("id");
  if (error) throw new Error(`Salvataggio delle impostazioni non riuscito: ${error.message}`);
  return { ok: data.length > 0 };
}

/** Indirizzo pubblico del logo: il bucket branding è pubblico (A-16). */
export function logoPublicUrl(path: string): string {
  const { url } = getPublicSupabaseEnv();
  return `${url}/storage/v1/object/public/${LOGO_BUCKET}/${encodeURIComponent(path)}`;
}

/** Carica il logo con un nome nuovo: l'indirizzo cambia e nessuna cache mostra il vecchio. */
export async function uploadLogo(file: Blob, contentType: string): Promise<string> {
  const extension =
    contentType === "image/png" ? "png" : contentType === "image/jpeg" ? "jpg" : "webp";
  const path = `logo-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { contentType, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`Caricamento del logo non riuscito: ${error.message}`);
  return path;
}

/** File del logo, per le icone dell'app (A-16). Null se non si trova. */
export async function downloadLogo(path: string): Promise<ArrayBuffer | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(LOGO_BUCKET).download(path);
  if (error || !data) return null;
  return data.arrayBuffer();
}

export async function removeLogo(path: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage.from(LOGO_BUCKET).remove([path]);
  if (error) throw new Error(`Eliminazione del logo non riuscita: ${error.message}`);
}
