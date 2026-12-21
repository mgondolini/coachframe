"use client";

import { createContext, type ReactNode, useContext } from "react";

import { useOnlinePresence } from "@/lib/supabase/realtime";

const OnlineContext = createContext<Set<string>>(new Set());

/** Persone online (C-04), condivise da elenco e conversazione: un solo canale di presenza. */
export function OnlineProvider({ children }: { children: ReactNode }) {
  const online = useOnlinePresence();
  return <OnlineContext value={online}>{children}</OnlineContext>;
}

export function useIsOnline(userId: string | null): boolean {
  const online = useContext(OnlineContext);
  return userId !== null && online.has(userId);
}
