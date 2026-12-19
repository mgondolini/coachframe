import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Bucket privato degli avatar: <user_id>/<file>. Lettura con link firmati. */
const BUCKET = "avatars";
const SIGNED_URL_SECONDS = 60 * 60;

function extensionFor(contentType: string): string {
  if (contentType === "image/webp") return "webp";
  if (contentType === "image/png") return "png";
  return "jpg";
}

function avatarPath(userId: string, contentType: string): string {
  return `${userId}/${Date.now()}.${extensionFor(contentType)}`;
}

/** Caricamento per un utente appena creato (non ha ancora una sessione): secret key. */
export async function uploadAvatarForNewUser(
  userId: string,
  file: Blob,
  contentType: string,
): Promise<string> {
  const supabase = createSupabaseAdminClient();
  const path = avatarPath(userId, contentType);
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType });
  if (error) throw new Error(`Caricamento dell'immagine non riuscito: ${error.message}`);
  return path;
}

export async function removeAvatarAsAdmin(path: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  await supabase.storage.from(BUCKET).remove([path]);
}

/** Caricamento dell'utente loggato, nella propria cartella (policy dello storage). */
export async function uploadOwnAvatar(
  userId: string,
  file: Blob,
  contentType: string,
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const path = avatarPath(userId, contentType);
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType });
  if (error) throw new Error(`Caricamento dell'immagine non riuscito: ${error.message}`);
  return path;
}

export async function removeOwnAvatar(path: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.storage.from(BUCKET).remove([path]);
}

/** Link firmati per mostrare gli avatar. Restituisce path → URL. */
export async function createSignedAvatarUrls(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  if (error) throw new Error(`Link delle immagini non riusciti: ${error.message}`);
  const urls = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}
