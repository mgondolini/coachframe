"use client";

import { History, MessageCircle, Paperclip, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { relativeDay } from "@/lib/chat";
import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { cn } from "@/lib/utils";
import { loadChatListAction } from "@/server/actions/chat.actions";
import type { ChatList as ChatListData, ChatSummary } from "@/server/services/chat.service";

import { ChatAvatar } from "./chat-avatar";
import { CHAT_CHANGED_EVENT } from "./chat-events";
import { GroupDialog } from "./group-dialog";
import { useChatName } from "./use-chat-name";

type ChatListProps = { initial: ChatListData; basePath: string };

/**
 * Elenco delle chat (C-05): dalla più recente, con i messaggi da leggere e la ricerca per nome.
 * Si ricarica quando arriva un messaggio o quando si legge una chat.
 */
export function ChatList({ initial, basePath }: ChatListProps) {
  const t = useTranslations("chat.list");
  const chatName = useChatName();
  const [list, setList] = useState(initial);
  const [query, setQuery] = useState("");
  const selected = useSelectedLayoutSegment();
  const timer = useRef<number | null>(null);

  function reload(delay = 0) {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const result = await loadChatListAction();
      if (result.ok) setList(result.data);
    }, delay);
  }

  // Un messaggio nuovo: si aspetta che la chat aperta lo segni come letto.
  useRealtimeInserts("messages", () => reload(1200));

  useEffect(() => {
    const onChange = () => reload();
    window.addEventListener(CHAT_CHANGED_EVENT, onChange);
    return () => {
      window.removeEventListener(CHAT_CHANGED_EVENT, onChange);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const needle = query.trim().toLocaleLowerCase("it");
  const visible = needle
    ? list.conversations.filter((chat) => chatName(chat).toLocaleLowerCase("it").includes(needle))
    : list.conversations;

  return (
    <nav aria-label={t("label")} className="flex min-h-0 flex-1 flex-col gap-2 p-3">
      <div className="flex flex-col gap-2">
        {list.canStart ? (
          <Button asChild className="min-h-11 rounded-[14px] text-base font-semibold">
            <Link href={`${basePath}/nuova`}>
              <Plus aria-hidden className="size-5" />
              {t("new")}
            </Link>
          </Button>
        ) : null}
        {list.canCreateGroups ? (
          <GroupDialog
            mode={{ kind: "create" }}
            trigger={
              <Button type="button" variant="outline" className="min-h-11 rounded-[14px] text-base">
                <Plus aria-hidden className="size-5" />
                {t("newGroup")}
              </Button>
            }
          />
        ) : null}
        {list.conversations.length > 0 ? (
          <label className="flex min-h-11 items-center gap-2 rounded-[14px] border border-input bg-card px-3 focus-within:ring-3 focus-within:ring-ring/50">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">{t("searchLabel")}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </label>
        ) : null}
      </div>

      {list.conversations.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-brand">
            <MessageCircle aria-hidden className="size-6" />
          </span>
          <p className="font-semibold text-foreground">{t("emptyTitle")}</p>
          <p className="text-sm text-muted-foreground">
            {list.canCreateGroups ? t("emptyStaff") : t("emptyClient")}
          </p>
        </div>
      ) : (
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1">
          {visible.map((chat) => (
            <li key={chat.id}>
              <ChatRow
                chat={chat}
                name={chatName(chat)}
                href={`${basePath}/${chat.id}`}
                active={selected === chat.id}
              />
            </li>
          ))}
          {visible.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("noResults", { query: query.trim() })}
            </li>
          ) : null}
        </ul>
      )}

      {!list.canCreateGroups ? (
        <p className="px-2 pt-2 text-xs text-muted-foreground">{t("footnote")}</p>
      ) : null}
    </nav>
  );
}

function ChatRow({
  chat,
  name,
  href,
  active,
}: {
  chat: ChatSummary;
  name: string;
  href: string;
  active: boolean;
}) {
  const t = useTranslations("chat.list");
  const format = useFormatter();
  const last = chat.lastMessage;
  const text = last ? last.preview || t("attachment") : t("noMessages");
  const preview = !last
    ? text
    : last.mine
      ? t("you", { text })
      : (chat.type === "group" || chat.type === "announcements") && last.senderFirstName
        ? t("sender", { name: last.senderFirstName, text })
        : text;
  const day = relativeDay(chat.lastActivityAt);
  const date = new Date(chat.lastActivityAt);
  const when =
    day === "today"
      ? format.dateTime(date, "time")
      : day === "yesterday"
        ? t("yesterday")
        : format.dateTime(date, "dayMonth");

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-[14px] p-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "bg-secondary" : "hover:bg-accent",
      )}
    >
      <ChatAvatar chat={chat} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          <time
            dateTime={chat.lastActivityAt}
            suppressHydrationWarning
            className="shrink-0 text-xs text-muted-foreground"
          >
            {when}
          </time>
        </span>
        <span className="flex items-center gap-2">
          {chat.readOnlyReason === "former_coach" ? (
            <History aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          ) : null}
          {last?.hasAttachment ? (
            <Paperclip aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          ) : null}
          <span
            className={cn(
              "flex-1 truncate text-sm",
              chat.unread > 0 ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {chat.readOnlyReason === "former_coach"
              ? t("historyPreview", { text: preview })
              : preview}
          </span>
          {chat.unread > 0 ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
              <span aria-hidden>{chat.unread > 99 ? "99+" : chat.unread}</span>
              <span className="sr-only">{t("unread", { count: chat.unread })}</span>
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}
