"use client";

import { BellOff, Flag, History, MessageCircle, Paperclip, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CONTROL_HEIGHT, CONTROL_RADIUS } from "@/components/ui/control";
import { relativeDay } from "@/lib/chat";
import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { cn } from "@/lib/utils";
import { loadChatListAction, searchChatMessagesAction } from "@/server/actions/chat.actions";
import type {
  ChatList as ChatListData,
  ChatSummary,
  MessageMatch,
} from "@/server/services/chat.service";

import { ChatAvatar } from "./chat-avatar";
import { CHAT_CHANGED_EVENT } from "./chat-events";
import { GroupDialog } from "./group-dialog";
import { useIsOnline } from "./online-context";
import { useChatName } from "./use-chat-name";

type ChatListProps = { initial: ChatListData; basePath: string };

const SEARCH_DELAY_MS = 300;
const SEARCH_MIN_LENGTH = 2;

/**
 * Elenco delle chat (C-05): dalla più recente, con i messaggi da leggere, la ricerca per nome
 * e nel testo dei messaggi.
 * Si ricarica quando arriva un messaggio o quando si legge una chat.
 */
export function ChatList({ initial, basePath }: ChatListProps) {
  const t = useTranslations("chat.list");
  const chatName = useChatName();
  const [list, setList] = useState(initial);
  const [query, setQuery] = useState("");
  const selected = useSelectedLayoutSegment();
  const timer = useRef<number | null>(null);
  const [matches, setMatches] = useState<{ query: string; items: MessageMatch[] }>({
    query: "",
    items: [],
  });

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

  const trimmed = query.trim();

  // Ricerca nel testo dei messaggi, sul server, dopo una breve pausa di scrittura.
  useEffect(() => {
    if (trimmed.length < SEARCH_MIN_LENGTH) return;
    let cancelled = false;
    const id = window.setTimeout(async () => {
      const result = await searchChatMessagesAction(trimmed);
      if (!cancelled && result.ok) setMatches({ query: trimmed, items: result.data });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [trimmed]);

  const needle = trimmed.toLocaleLowerCase("it");
  const visible = needle
    ? list.conversations.filter((chat) => chatName(chat).toLocaleLowerCase("it").includes(needle))
    : list.conversations;
  const byId = new Map(list.conversations.map((chat) => [chat.id, chat]));
  const messageMatches =
    trimmed.length >= SEARCH_MIN_LENGTH && matches.query === trimmed
      ? matches.items.filter((match) => byId.has(match.conversationId))
      : [];

  return (
    <nav aria-label={t("label")} className="flex min-h-0 flex-1 flex-col gap-2 p-3">
      <div className="flex flex-col gap-2">
        {list.canStart ? (
          <Button asChild className="w-full text-base font-semibold">
            <Link href={`${basePath}/nuova`}>
              <Plus aria-hidden className="size-5" />
              {t("new")}
            </Link>
          </Button>
        ) : null}
        {list.openReports !== null ? (
          <Link
            href={`${basePath}/segnalazioni`}
            className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Flag aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1">{t("reports")}</span>
            {list.openReports > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
                <span aria-hidden>{list.openReports}</span>
                <span className="sr-only">{t("openReports", { count: list.openReports })}</span>
              </span>
            ) : null}
          </Link>
        ) : null}
        {list.canCreateGroups ? (
          <GroupDialog
            mode={{ kind: "create" }}
            trigger={
              <Button type="button" variant="outline" className="w-full text-base">
                <Plus aria-hidden className="size-5" />
                {t("newGroup")}
              </Button>
            }
          />
        ) : null}
        {list.conversations.length > 0 ? (
          <label
            className={cn(
              CONTROL_HEIGHT.default,
              CONTROL_RADIUS,
              "flex w-full items-center gap-2 border border-input bg-card px-3 focus-within:ring-3 focus-within:ring-ring/50",
            )}
          >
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
          {visible.length === 0 && messageMatches.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t("noResults", { query: trimmed })}
            </li>
          ) : null}
          {messageMatches.length > 0 ? (
            <li>
              <p className="px-2.5 pt-3 pb-1 text-xs font-semibold text-muted-foreground">
                {t("inMessages")}
              </p>
              <ul className="flex flex-col gap-1">
                {messageMatches.map((match) => {
                  const chat = byId.get(match.conversationId)!;
                  return (
                    <li key={match.messageId}>
                      <MatchRow
                        chat={chat}
                        name={chatName(chat)}
                        match={match}
                        href={`${basePath}/${chat.id}`}
                      />
                    </li>
                  );
                })}
              </ul>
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

  const online = useIsOnline(
    chat.type === "group" || chat.type === "announcements" ? null : chat.peerId,
  );

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-[14px] p-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "bg-secondary" : "hover:bg-accent",
      )}
    >
      <ChatAvatar chat={chat} online={online} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          {online ? <span className="sr-only">{t("online")}</span> : null}
          {chat.muted ? (
            <>
              <BellOff aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">{t("muted")}</span>
            </>
          ) : null}
          <span className="flex-1" />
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

function MatchRow({
  chat,
  name,
  match,
  href,
}: {
  chat: ChatSummary;
  name: string;
  match: MessageMatch;
  href: string;
}) {
  const format = useFormatter();
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 rounded-[14px] p-2.5 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ChatAvatar chat={chat} className="size-9" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          <time
            dateTime={match.createdAt}
            suppressHydrationWarning
            className="shrink-0 text-xs text-muted-foreground"
          >
            {format.dateTime(new Date(match.createdAt), "dayMonth")}
          </time>
        </span>
        <span className="line-clamp-2 text-sm text-muted-foreground">{match.excerpt}</span>
      </span>
    </Link>
  );
}
