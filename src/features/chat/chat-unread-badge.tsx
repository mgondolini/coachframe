"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { loadUnreadCountAction } from "@/server/actions/chat.actions";

import { CHAT_CHANGED_EVENT } from "./chat-events";

/** Badge dei messaggi da leggere nella voce Chat del menu (C-05, H-02), in tempo reale. */
export function ChatUnreadBadge({ initial }: { initial: number }) {
  const t = useTranslations("chat");
  const [count, setCount] = useState(initial);

  async function reload() {
    const result = await loadUnreadCountAction();
    if (result.ok) setCount(result.data);
  }

  useRealtimeInserts("messages", () => {
    // La lettura parte dopo che la chat aperta ha segnato il messaggio come letto.
    window.setTimeout(() => void reload(), 1500);
  });

  useEffect(() => {
    const onChange = () => void reload();
    window.addEventListener(CHAT_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CHAT_CHANGED_EVENT, onChange);
  }, []);

  if (count <= 0) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-xs font-bold text-primary-foreground">
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t("unreadNav", { count })}</span>
    </span>
  );
}
