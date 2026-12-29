import "server-only";

import { cache } from "react";
import sharp from "sharp";

import { leafIconSvg } from "@/lib/brand-mark";
import { PWA_COLORS, PWA_ICONS, type PwaIconVariant } from "@/lib/pwa";
import * as settingsRepository from "@/server/repositories/settings.repository";

/** Nome mostrato se la riga delle impostazioni non c'è (non dovrebbe succedere). */
const DEFAULT_APP_NAME = "WellUp";

export type Branding = { appName: string; logoUrl: string | null; logoPath: string | null };

/**
 * Nome e logo dello studio (A-15, A-17). Si leggono a ogni richiesta (una volta sola per
 * richiesta): un cambio dalle Impostazioni si vede subito, senza deploy.
 */
export const getBranding = cache(async (): Promise<Branding> => {
  const settings = await settingsRepository.getAppSettings();
  const logoPath = settings?.logo_path ?? null;
  return {
    appName: settings?.app_name ?? DEFAULT_APP_NAME,
    logoPath,
    logoUrl: logoPath ? settingsRepository.logoPublicUrl(logoPath) : null,
  };
});

export async function getAppName(): Promise<string> {
  return (await getBranding()).appName;
}

/**
 * Salva nome e logo (A-15, A-16). Il logo nuovo si carica prima; il vecchio si toglie solo
 * dopo il salvataggio, così l'app non resta mai senza un file valido.
 */
export async function updateBranding(input: {
  appName: string;
  logo: { file: Blob; type: string } | null;
  removeLogo: boolean;
}): Promise<{ ok: true } | { ok: false; reason: "not_allowed" }> {
  const current = await getBranding();
  const uploaded = input.logo
    ? await settingsRepository.uploadLogo(input.logo.file, input.logo.type)
    : null;
  const logoPath = uploaded ?? (input.removeLogo ? null : current.logoPath);

  const saved = await settingsRepository.updateAppSettings({
    app_name: input.appName,
    logo_path: logoPath,
  });
  if (!saved.ok) {
    if (uploaded) await settingsRepository.removeLogo(uploaded);
    return { ok: false, reason: "not_allowed" };
  }
  if (current.logoPath && current.logoPath !== logoPath) {
    await settingsRepository.removeLogo(current.logoPath);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Icone dell'app installabile (NF-02, A-16): dal logo, o dalle foglie del marchio.
// ---------------------------------------------------------------------------

/** Versione delle icone: cambia con il logo. */
export async function getPwaIconVersion(): Promise<string> {
  return (await getBranding()).logoPath ?? "foglie";
}

/**
 * Icona PNG quadrata. Il logo si ridimensiona su fondo bianco (con margine per l'icona
 * "maskable", che il telefono può ritagliare a cerchio); senza logo, le foglie del marchio
 * sul verde foresta del tema.
 */
export async function renderPwaIcon(variant: PwaIconVariant): Promise<Uint8Array<ArrayBuffer>> {
  const size = PWA_ICONS[variant];
  const branding = await getBranding();
  const logo = branding.logoPath ? await settingsRepository.downloadLogo(branding.logoPath) : null;
  if (logo) {
    const padding = variant === "maskable" ? Math.round(size * 0.1) : 0;
    const inner = size - padding * 2;
    const png = await sharp(Buffer.from(logo))
      .resize(inner, inner, { fit: "contain", background: PWA_COLORS.logoBackground })
      .extend({
        top: padding,
        bottom: padding,
        left: padding,
        right: padding,
        background: PWA_COLORS.logoBackground,
      })
      .flatten({ background: PWA_COLORS.logoBackground })
      .png()
      .toBuffer();
    return Uint8Array.from(png);
  }
  const leaf = leafIconSvg({
    background: PWA_COLORS.theme,
    leaf: PWA_COLORS.onTheme,
    accent: PWA_COLORS.accent,
  });
  const png = await sharp(Buffer.from(leaf), { density: Math.ceil((size / 48) * 144) })
    .resize(size, size)
    .png()
    .toBuffer();
  return Uint8Array.from(png);
}
