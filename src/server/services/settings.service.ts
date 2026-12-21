import "server-only";

import { ImageResponse } from "next/og";
import { cache, createElement } from "react";
import sharp from "sharp";

import { PWA_COLORS, PWA_ICONS, type PwaIconVariant, appInitial } from "@/lib/pwa";
import * as settingsRepository from "@/server/repositories/settings.repository";

/** Nome mostrato se la riga delle impostazioni non c'è (non dovrebbe succedere). */
const DEFAULT_APP_NAME = "Coachframe";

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
// Icone dell'app installabile (NF-02, A-16): dal logo, o dall'iniziale del nome.
// ---------------------------------------------------------------------------

/** Versione delle icone: cambia con il logo o con il nome. */
export async function getPwaIconVersion(): Promise<string> {
  const branding = await getBranding();
  return branding.logoPath ?? `nome-${appInitial(branding.appName)}`;
}

/**
 * Icona PNG quadrata. Il logo si ridimensiona su fondo bianco (con margine per l'icona
 * "maskable", che il telefono può ritagliare a cerchio); senza logo, l'iniziale del nome
 * in bianco sul viola del tema.
 */
export async function renderPwaIcon(
  variant: PwaIconVariant,
): Promise<Uint8Array<ArrayBuffer> | Response> {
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
  return new ImageResponse(
    createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: PWA_COLORS.theme,
          color: PWA_COLORS.onTheme,
          fontSize: Math.round(size * (variant === "maskable" ? 0.45 : 0.6)),
          fontWeight: 700,
        },
      },
      appInitial(branding.appName),
    ),
    { width: size, height: size },
  );
}
