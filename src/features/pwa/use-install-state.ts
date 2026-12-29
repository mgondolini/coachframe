"use client";

import { useSyncExternalStore } from "react";

import {
  detectBrowser,
  detectPlatform,
  getInstallPrompt,
  type InstallBrowser,
  type InstallPlatform,
  isInstalled,
  isPushSupportedHere,
  type PushPermission,
  readBrowserEnv,
  readPermission,
  subscribeInstallState,
  wasJustInstalled,
} from "@/lib/install-state";

export type InstallState = {
  /** Falso sul server e al primo render: i banner aspettano di sapere com'è il dispositivo. */
  ready: boolean;
  installed: boolean;
  platform: InstallPlatform;
  browser: InstallBrowser;
  /** C'è la richiesta di installazione di Chrome (beforeinstallprompt) pronta. */
  canPrompt: boolean;
  pushSupported: boolean;
  permission: PushPermission;
};

const SERVER_STATE: InstallState = {
  ready: false,
  installed: false,
  platform: "other",
  browser: "other",
  canPrompt: false,
  pushSupported: false,
  permission: "default",
};

let cached: InstallState = SERVER_STATE;

function read(): InstallState {
  const env = readBrowserEnv();
  if (!env) return SERVER_STATE;
  const next: InstallState = {
    ready: true,
    installed: isInstalled(env) || wasJustInstalled(),
    platform: detectPlatform(env),
    browser: detectBrowser(env),
    canPrompt: getInstallPrompt() !== null,
    pushSupported: isPushSupportedHere(),
    permission: readPermission(),
  };
  // Stesso oggetto se non cambia niente: useSyncExternalStore lo richiede.
  const same = (Object.keys(next) as (keyof InstallState)[]).every(
    (key) => next[key] === cached[key],
  );
  if (!same) cached = next;
  return cached;
}

/**
 * Installazione e notifiche su questo dispositivo (NF-02, NT-02): app installata,
 * piattaforma, browser, richiesta di installazione pronta, push e permesso. Si aggiorna da
 * solo quando cambiano.
 */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribeInstallState, read, () => SERVER_STATE);
}
