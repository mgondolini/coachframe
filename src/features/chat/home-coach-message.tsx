"use client";

import { MessageCircle, Paperclip } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { relativeDay } from "@/lib/chat";
import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { loadHomeCoachMessageAction } from "@/server/actions/chat.actions";
import type { HomeCoachMessage as HomeCoachMessageData } from "@/server/services/chat.service";

import { ChatAvatar } from "./chat-avatar";

const CHAT_HREF = "/app/chat";
const CARD =
  "flex min-h-11 gap-3 rounded-[20px] border bg-card p-4 outline-none hover:border-brand focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Home del cliente (H-01): "Ultimo messaggio dai coach", il più recente tra le chat con i coach
 * di riferimento. Solo l'anteprima: tutta la card apre la conversazione. Si aggiorna quando
 * arriva un messaggio.
 */
export function HomeCoachMessage({ initial }: { initial: HomeCoachMessageData | null }) {
  const t = useTranslations("home.lastMessage");
  const [data, setData] = useState(initial);
  const timer = useRef<number | null>(null);

  useRealtimeInserts("messages", () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const result = await loadHomeCoachMessageAction();
      if (result.ok) setData(result.data);
    }, 300);
  });

  const href = data ? `${CHAT_HREF}/${data.chat.id}` : CHAT_HREF;

  return (
    <section aria-labelledby="ultimo-messaggio-coach" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ultimo-messaggio-coach" className="text-lg font-semibold text-foreground">
          {t("title")}
        </h2>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          {t("open")}
        </Link>
      </div>
      {data ? (
        <MessagePreview data={data} href={href} />
      ) : (
        <Link href={CHAT_HREF} className={`${CARD} items-center`}>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-brand">
            <MessageCircle aria-hidden className="size-5" />
          </span>
          <span className="flex-1 text-base text-muted-foreground">{t("empty")}</span>
        </Link>
      )}
    </section>
  );
}

/** Anteprima dell'ultimo messaggio: avatar, nome, ora e al massimo tre righe di testo. */
function MessagePreview({ data, href }: { data: HomeCoachMessageData; href: string }) {
  const t = useTranslations("home.lastMessage");
  const tc = useTranslations("chat");
  const format = useFormatter();
  const { chat, message } = data;
  const name = message.sender.name ?? tc("deletedAccount");
  const date = new Date(message.createdAt);
  const day = relativeDay(message.createdAt);
  const when =
    day === "today"
      ? format.dateTime(date, "time")
      : day === "yesterday"
        ? t("yesterday", { time: format.dateTime(date, "time") })
        : format.dateTime(date, "dayMonth");
  return (
    <Link href={href} className={CARD}>
      <ChatAvatar chat={chat} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold text-foreground">{name}</span>
          <time
            dateTime={message.createdAt}
            suppressHydrationWarning
            className="text-sm text-muted-foreground"
          >
            {when}
          </time>
        </span>
        {message.body ? (
          <span className="line-clamp-3 text-base leading-6 wrap-anywhere whitespace-pre-line text-foreground">
            {message.body}
          </span>
        ) : null}
        {message.attachment ? (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Paperclip aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{message.attachment.name}</span>
          </span>
        ) : null}
      </span>
    </Link>
  );
}
