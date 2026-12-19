import "server-only";

import { cache } from "react";

import * as settingsRepository from "@/server/repositories/settings.repository";

/** Nome mostrato se la riga delle impostazioni non c'è (non dovrebbe succedere). */
const DEFAULT_APP_NAME = "Coachframe";

export const getAppName = cache(async (): Promise<string> => {
  const settings = await settingsRepository.getAppSettings();
  return settings?.app_name ?? DEFAULT_APP_NAME;
});
