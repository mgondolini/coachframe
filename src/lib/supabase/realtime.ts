"use client";

import { useEffect, useRef } from "react";

import { createSupabaseBrowserClient } from "./browser";

type RealtimeTable = "posts" | "comments" | "notifications" | "messages";

/**
 * Nuove righe in tempo reale (Supabase Realtime, Postgres Changes). Realtime applica la RLS:
 * arrivano solo le righe che chi guarda può leggere. Del record serve solo l'id: il resto si
 * carica dal server, con i permessi di sempre.
 */
export function useRealtimeInserts(
  table: RealtimeTable,
  onInsert: (row: Record<string, unknown>) => void,
  options: { filter?: string; enabled?: boolean } = {},
) {
  const { filter, enabled = true } = options;
  const handler = useRef(onInsert);
  useEffect(() => {
    handler.current = onInsert;
  });

  useEffect(() => {
    if (!enabled) return;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(`${table}-${filter ?? "tutti"}-${crypto.randomUUID()}`);
    let closed = false;

    void (async () => {
      // Il token della sessione: senza, Realtime vede un utente anonimo e non manda nulla.
      await supabase.realtime.setAuth();
      if (closed) return;
      channel
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table, ...(filter ? { filter } : {}) },
          (payload) => handler.current(payload.new),
        )
        .subscribe();
    })();

    return () => {
      closed = true;
      void supabase.removeChannel(channel);
    };
  }, [table, filter, enabled]);
}
