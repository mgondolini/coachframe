/** Carica un file sul link firmato dello storage, come fa supabase-js (uploadToSignedUrl). */
export async function uploadToSignedUrl(signedUrl: string, file: File): Promise<boolean> {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  try {
    const response = await fetch(signedUrl, {
      method: "PUT",
      body,
      headers: { "x-upsert": "false" },
    });
    return response.ok;
  } catch {
    return false;
  }
}
