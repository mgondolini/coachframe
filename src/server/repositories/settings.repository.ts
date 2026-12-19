import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type AppSettingsRow = Tables<"app_settings">;

/** L'unica riga di app_settings, leggibile anche da chi non è loggato. */
export async function getAppSettings(): Promise<AppSettingsRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("app_settings").select("*").maybeSingle();
  if (error) throw new Error(`Lettura delle impostazioni non riuscita: ${error.message}`);
  return data;
}
