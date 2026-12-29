"use client";

import { useEffect } from "react";

import { listenForInstallPrompt } from "@/lib/install-state";
import { SERVICE_WORKER_URL } from "@/lib/push-device";

/**
 * Registra il service worker (NF-02): serve a installare l'app e a ricevere le push. Tiene
 * anche da parte la richiesta di installazione di Chrome, che arriva una volta sola.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    listenForInstallPrompt();
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(SERVICE_WORKER_URL).catch(() => {
      // Senza service worker l'app funziona lo stesso, solo senza push.
    });
  }, []);
  return null;
}
