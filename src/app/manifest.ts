import type { MetadataRoute } from "next";

import { PWA_COLORS, pwaIconUrl } from "@/lib/pwa";
import { getBranding, getPwaIconVersion } from "@/server/services/settings.service";

/**
 * Manifest dell'app installabile (NF-02, A-17): nome e icone dalle impostazioni, così
 * cambiarli non richiede un nuovo deploy.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [{ appName }, version] = await Promise.all([getBranding(), getPwaIconVersion()]);
  return {
    id: "/",
    name: appName,
    short_name: appName,
    lang: "it",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: PWA_COLORS.background,
    theme_color: PWA_COLORS.theme,
    icons: [
      { src: pwaIconUrl("192", version), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: pwaIconUrl("512", version), sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: pwaIconUrl("maskable", version),
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
