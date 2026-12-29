"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { deviceParts, readBrowserEnv } from "@/lib/install-state";

/** Nome leggibile di questo dispositivo, da salvare con le push: "iPhone", "Chrome su Windows". */
export function useDeviceName(): () => string {
  const t = useTranslations("pushPrompt");
  return useCallback(() => {
    const env = readBrowserEnv();
    if (!env) return "";
    const parts = deviceParts(env);
    return "device" in parts ? parts.device : t("deviceName", parts);
  }, [t]);
}
