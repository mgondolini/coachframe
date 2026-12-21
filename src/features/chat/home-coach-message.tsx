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
import { notifyChatChanged } from "./chat-events";
import { MessageComposer } from "./message-composer";

/**
 * Home del cliente (H-01): "Ultimo messaggio dai coach", il più recente tra le chat con i coach
 * di riferimento, con la risposta rapida. Si aggiorna quando arriva un messaggio.
 */
export function HomeCoachMessage({ initial }: { initial: HomeCoachMessageData | null }) {
  const t = useTranslations("home.client.coachMessage");
  const tc = useTranslations("chat");
  const format = useFormatter();
  const [data, setData] = useState(initial);
  const [sent, setSent] = useState(false);
  const timer = useRef<number | null>(null);

  useRealtimeInserts("messages", () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const result = await loadHomeCoachMessageAction();
      if (result.ok) {
        setData((current) => {
          if (result.data && result.data.message.id !== current?.message.id) setSent(false);
          return result.data;
        });
      }
    }, 300);
  });

  const header = (
    <h2 id="ultimo-messaggio-coach" className="text-lg font-semibold text-foreground">
      {t("title")}
    </h2>
  );

  if (!data) {
    return (
      <section aria-labelledby="ultimo-messaggio-coach" className="flex flex-col gap-3">
        {header}
        <div className="flex items-center gap-3 rounded-[20px] border bg-card p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-brand">
            <MessageCircle aria-hidden className="size-5" />
          </span>
          <p className="flex-1 text-base text-muted-foreground">{t("empty")}</p>
        </div>
      </section>
    );
  }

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
  const href = `/app/chat/${chat.id}`;

  return (
    <section aria-labelledby="ultimo-messaggio-coach" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        {header}
        <Link
          href={href}
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          {t("open")}
        </Link>
      </div>
      <div className="overflow-hidden rounded-[20px] border bg-card">
        <div className="flex gap-3 p-4">
          <ChatAvatar chat={chat} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{name}</span>
              <time
                dateTime={message.createdAt}
                suppressHydrationWarning
                className="text-sm text-muted-foreground"
              >
                {when}
              </time>
            </p>
            {message.body ? (
              <p className="line-clamp-4 text-base leading-6 wrap-anywhere whitespace-pre-line">
                {message.body}
              </p>
            ) : null}
            {message.attachment ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Paperclip aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{message.attachment.name}</span>
              </p>
            ) : null}
          </div>
        </div>
        {chat.readOnlyReason === null ? (
          <>
            {sent ? (
              <p role="status" className="px-4 pb-2 text-sm font-medium text-foreground">
                {t("sent")}
              </p>
            ) : null}
            <MessageComposer
              conversationId={chat.id}
              onSent={() => {
                setSent(true);
                notifyChatChanged();
              }}
            />
          </>
        ) : null}
      </div>
    </section>
  );
}
