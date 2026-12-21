"use client";

import { useEffect } from "react";

import { SERVICE_WORKER_URL } from "@/lib/push-device";

/** Registra il service worker (NF-02): serve a installare l'app e a ricevere le push. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(SERVICE_WORKER_URL).catch(() => {
      // Senza service worker l'app funziona lo stesso, solo senza push.
    });
  }, []);
  return null;
}
