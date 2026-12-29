"use client";

import { ArrowLeft, Eye, MessageCircle, Settings2 } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { lastReadMessageId, mergeMessages, relativeDay, romeDay } from "@/lib/chat";
import { CHAT_PAGE_SIZE, CHAT_TYPING_TIMEOUT_MS } from "@/lib/constants";
import {
  type ConversationSignal,
  useConversationSignals,
  useRealtimeInserts,
} from "@/lib/supabase/realtime";
import {
  loadMessageAction,
  loadOlderMessagesAction,
  markConversationReadAction,
} from "@/server/actions/chat.actions";
import type { ChatMessage, Conversation, MessageCursor } from "@/server/services/chat.service";

import { ChatAvatar } from "./chat-avatar";
import { ConversationMenu } from "./conversation-menu";
import { notifyChatChanged } from "./chat-events";
import { GroupDialog } from "./group-dialog";
import { MessageComposer } from "./message-composer";
import { MessageItem } from "./message-item";
import { useIsOnline } from "./online-context";
import { useMobileViewport } from "./use-mobile-viewport";

type ConversationViewProps = {
  conversation: Conversation;
  basePath: string;
  draft?: string;
};

/**
 * Una conversazione (C-03): messaggi dal più vecchio, i precedenti a blocchi, i nuovi in tempo
 * reale. Aprendola si segna come letta. Se non si può scrivere, al posto del campo c'è il motivo.
 */
export function ConversationView({ conversation, basePath, draft }: ConversationViewProps) {
  const t = useTranslations("chat");
  const errorText = useErrorText();
  const format = useFormatter();
  const { summary, members, canManage, viewer } = conversation;
  const id = summary.id;
  const [messages, setMessages] = useState<ChatMessage[]>(conversation.page.messages);
  const [cursor, setCursor] = useState<MessageCursor | null>(conversation.page.cursor);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const fullScreen = useRef<HTMLElement>(null);
  useMobileViewport(fullScreen);
  // Dopo aver caricato i precedenti si resta dove si era; con un messaggio nuovo si scende.
  const keepFrom = useRef<number | null>(null);
  const stickToBottom = useRef(true);
  const [peerReadAt, setPeerReadAt] = useState(summary.peerLastReadAt);
  const [typing, setTyping] = useState<string | null>(null);
  const typingTimer = useRef<number | null>(null);
  const peerOnline = useIsOnline(summary.peerId);

  // "Sta scrivendo" e "Letto" (C-04): segnali sul canale privato della chat, senza scritture.
  const send = useConversationSignals(id, (signal: ConversationSignal) => {
    if (signal.userId === viewer.id) return;
    if (signal.type === "typing") {
      setTyping(signal.name);
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
      typingTimer.current = window.setTimeout(() => setTyping(null), CHAT_TYPING_TIMEOUT_MS);
      return;
    }
    if (signal.userId === summary.peerId) {
      setPeerReadAt((current) =>
        current && Date.parse(current) > Date.parse(signal.at) ? current : signal.at,
      );
    }
  });

  useEffect(
    () => () => {
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
    },
    [],
  );

  function markRead() {
    void markConversationReadAction(id).then((result) => {
      notifyChatChanged();
      if (result.ok) send({ type: "read", userId: viewer.id, at: result.data });
    });
  }

  useEffect(() => {
    markRead();
    // Solo all'apertura: i messaggi nuovi la segnano di nuovo come letta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (keepFrom.current !== null) {
      element.scrollTop = element.scrollHeight - keepFrom.current;
      keepFrom.current = null;
    } else if (stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages]);

  function onScroll() {
    const element = scroller.current;
    if (!element) return;
    stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
  }

  useRealtimeInserts(
    "messages",
    async (row) => {
      const messageId = typeof row.id === "string" ? row.id : null;
      if (!messageId || messages.some((message) => message.id === messageId)) return;
      const result = await loadMessageAction({ conversationId: id, messageId });
      if (!result.ok || !result.data) return;
      const message = result.data;
      setMessages((current) => mergeMessages(current, [message]));
      if (!message.mine) {
        setTyping(null);
        markRead();
      }
    },
    { filter: `conversation_id=eq.${id}` },
  );

  function loadOlder() {
    if (!cursor) return;
    setLoadError(null);
    startLoading(async () => {
      const result = await loadOlderMessagesAction({
        conversationId: id,
        cursor,
        limit: CHAT_PAGE_SIZE,
      });
      if (!result.ok) return setLoadError(errorText(result.error) ?? null);
      keepFrom.current = scroller.current
        ? scroller.current.scrollHeight - scroller.current.scrollTop
        : null;
      setMessages((current) => mergeMessages(current, result.data.messages));
      setCursor(result.data.cursor);
    });
  }

  function onSent(message: ChatMessage) {
    stickToBottom.current = true;
    setMessages((current) => mergeMessages(current, [message]));
    notifyChatChanged();
  }

  const name = summary.name ?? t("deletedAccount");
  const topics = summary.topics.join(", ");
  const subtitle =
    summary.type === "group"
      ? t("conversation.members", { count: summary.memberCount })
      : summary.type === "announcements"
        ? t("conversation.announcementsMembers", { count: summary.memberCount })
        : summary.type === "coach"
          ? summary.peerIsStaff
            ? topics
              ? t("conversation.roleCoachTopics", { topics })
              : t("conversation.roleCoach")
            : topics
              ? t("conversation.roleClientTopics", { topics })
              : t("conversation.roleParticipant")
          : summary.peerIsStaff
            ? t("conversation.roleStaff")
            : t("conversation.roleParticipant");
  const isGroup = summary.type === "group" || summary.type === "announcements";
  const readId = isGroup ? null : lastReadMessageId(messages, peerReadAt);

  return (
    <section
      ref={fullScreen}
      aria-label={t("conversation.label", { name })}
      // Sotto i 768 px a tutto schermo, al posto dell'intestazione e della barra in basso
      // dell'app (le nasconde il layout grazie a data-chat-open, vedi useMobileViewport): alta
      // quanto la parte visibile della pagina, così il campo resta sopra la tastiera.
      className="flex min-h-0 flex-1 flex-col bg-background max-md:fixed max-md:inset-x-0 max-md:top-(--vv-top,0px) max-md:z-50 max-md:h-(--vv-height,100dvh)"
    >
      <header className="flex items-center gap-3 border-b bg-card px-2 py-2.5 max-md:h-14 max-md:shrink-0 max-md:gap-2 max-md:py-0 sm:px-4">
        <Button asChild variant="ghost" size="icon" className="shrink-0 lg:hidden">
          <Link href={basePath} aria-label={t("conversation.back")}>
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
        </Button>
        <ChatAvatar chat={summary} online={peerOnline} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate text-base font-semibold text-foreground">{name}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {peerOnline ? t("conversation.online", { role: subtitle }) : subtitle}
          </p>
        </div>
        {canManage && (summary.type === "group" || summary.type === "announcements") ? (
          <GroupDialog
            mode={{
              kind: "edit",
              conversationId: id,
              type: summary.type,
              title: summary.name ?? "",
              members,
            }}
            trigger={
              <Button type="button" variant="outline" className="shrink-0">
                <Settings2 aria-hidden className="size-4" />
                {t("conversation.manage")}
              </Button>
            }
          />
        ) : null}
        <ConversationMenu conversationId={id} muted={summary.muted} canReport={viewer.isClient} />
      </header>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4 md:px-6"
      >
        {cursor ? (
          <div className="flex flex-col items-center gap-2 pb-4">
            <Button
              type="button"
              variant="outline"

              onClick={loadOlder}
              disabled={loading}
            >
              {t("conversation.loadOlder")}
            </Button>
            {loadError ? (
              <p role="alert" className="text-sm text-destructive">
                {loadError}
              </p>
            ) : null}
          </div>
        ) : null}
        {messages.length === 0 ? (
          <div className="m-auto flex flex-col items-center gap-2 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-brand">
              <MessageCircle aria-hidden className="size-6" />
            </span>
            <p className="font-semibold">{t("conversation.emptyTitle")}</p>
            {summary.readOnlyReason ? null : (
              <p className="text-sm text-muted-foreground">{t("conversation.emptyDescription")}</p>
            )}
          </div>
        ) : (
          <ol
            role="log"
            aria-label={t("conversation.log")}
            aria-live="polite"
            className="mt-auto flex flex-col gap-3 max-md:gap-0"
          >
            {messages.map((message, index) => {
              const day = romeDay(message.createdAt);
              const previous = messages[index - 1];
              const newDay = !previous || romeDay(previous.createdAt) !== day;
              // Sotto i 768 px i messaggi consecutivi della stessa persona stanno a 4 px. Il
              // messaggio non porta l'id di chi scrive: bastano "mio" e nome con foto.
              const continued =
                !newDay &&
                previous !== undefined &&
                previous.mine === message.mine &&
                (message.mine ||
                  (previous.sender.name === message.sender.name &&
                    previous.sender.avatarUrl === message.sender.avatarUrl));
              const relative = relativeDay(message.createdAt);
              return (
                <Fragment key={message.id}>
                  {newDay ? (
                    <li className="self-center rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-muted-foreground max-md:mt-3 max-md:first:mt-0">
                      {relative === "today"
                        ? t("conversation.today")
                        : relative === "yesterday"
                          ? t("conversation.yesterday")
                          : format.dateTime(new Date(message.createdAt), "weekday")}
                    </li>
                  ) : null}
                  <MessageItem
                    message={message}
                    showSender={isGroup}
                    read={message.id === readId}
                    continued={continued}
                  />
                </Fragment>
              );
            })}
          </ol>
        )}
      </div>

      {summary.readOnlyReason ? (
        <p className="flex items-start gap-3 border-t bg-card px-4 py-4 text-base text-foreground">
          <Eye aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
          {summary.readOnlyReason === "announcements"
            ? t("readOnly.announcements")
            : summary.readOnlyReason === "former_coach"
              ? t("readOnly.formerCoach")
              : summary.readOnlyReason === "stopped"
                ? t("readOnly.stopped")
                : t("readOnly.noPeer")}
        </p>
      ) : (
        <>
          <p
            aria-live="polite"
            className="min-h-5 px-4 text-xs font-semibold text-muted-foreground"
          >
            {typing ? t("conversation.typing", { name: typing }) : null}
          </p>
          <MessageComposer
            conversationId={id}
            initialDraft={draft}
            onSent={onSent}
            onTyping={() => send({ type: "typing", userId: viewer.id, name: viewer.firstName })}
          />
        </>
      )}
    </section>
  );
}
