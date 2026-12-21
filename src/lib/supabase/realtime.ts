"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";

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

/**
 * Persone online (C-04), con Presence sul canale privato "online": ognuno annuncia solo il
 * proprio id, niente si scrive nel database. Restituisce gli id delle persone collegate.
 */
export function useOnlinePresence(): Set<string> {
  const [online, setOnline] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let channel: RealtimeChannel | null = null;
    let closed = false;

    void (async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId || closed) return;
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase.channel("online", {
        config: { private: true, presence: { key: userId } },
      });
      channel
        .on("presence", { event: "sync" }, () => {
          setOnline(new Set(Object.keys(channel?.presenceState() ?? {})));
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void channel?.track({});
        });
    })();

    return () => {
      closed = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, []);

  return online;
}

export type ConversationSignal =
  { type: "typing"; userId: string; name: string } | { type: "read"; userId: string; at: string };

/**
 * Canale privato di una conversazione (C-04), solo per i membri: "sta scrivendo" e "Letto" con
 * Broadcast, senza scritture nel database. Restituisce la funzione per mandare un segnale.
 */
export function useConversationSignals(
  conversationId: string,
  onSignal: (signal: ConversationSignal) => void,
): (signal: ConversationSignal) => void {
  const handler = useRef(onSignal);
  const channelRef = useRef<RealtimeChannel | null>(null);
  useEffect(() => {
    handler.current = onSignal;
  });

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let closed = false;

    void (async () => {
      await supabase.realtime.setAuth();
      if (closed) return;
      const channel = supabase.channel(`chat:${conversationId}`, {
        config: { private: true, broadcast: { self: false } },
      });
      channel
        .on("broadcast", { event: "signal" }, ({ payload }) => {
          handler.current(payload as ConversationSignal);
        })
        .subscribe();
      channelRef.current = channel;
    })();

    return () => {
      closed = true;
      if (channelRef.current) void supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    };
  }, [conversationId]);

  return useCallback((signal: ConversationSignal) => {
    void channelRef.current?.send({ type: "broadcast", event: "signal", payload: signal });
  }, []);
}
