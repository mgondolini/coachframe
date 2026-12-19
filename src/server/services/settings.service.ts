import "server-only";

import { cache } from "react";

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
