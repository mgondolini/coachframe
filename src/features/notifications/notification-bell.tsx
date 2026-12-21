"use client";

import {
  AtSign,
  Bell,
  Flag,
  LockOpen,
  MessageCircle,
  MessagesSquare,
  PlaySquare,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PostTime } from "@/features/board/post-time";
import { CHAT_CHANGED_EVENT } from "@/features/chat/chat-events";
import { enumKey } from "@/i18n/keys";
import type { NotificationType } from "@/lib/constants";
import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { cn } from "@/lib/utils";
import {
  loadNotificationsAction,
  markNotificationsReadAction,
} from "@/server/actions/notifications.actions";
import type { NotificationList } from "@/server/services/notifications.service";

type NotificationBellProps = { userId: string; initial: NotificationList };

const ICONS: Record<NotificationType, typeof Bell> = {
  mention: AtSign,
  post_comment: MessageCircle,
  chat_message: MessagesSquare,
  chat_report: Flag,
  new_video: PlaySquare,
  module_unlocked: LockOpen,
};

/**
 * Campanella (NT-01, NT-03): badge con le non lette e lista che si aggiorna in tempo reale.
 * Ogni notifica dice solo il tipo di evento e porta al contenuto.
 */
export function NotificationBell({ userId, initial }: NotificationBellProps) {
  const t = useTranslations("notifications");
  const [list, setList] = useState(initial);
  const [pending, startTransition] = useTransition();

  async function reload() {
    const result = await loadNotificationsAction();
    if (result.ok) setList(result.data);
  }

  // Aprendo una chat se ne leggono anche le notifiche: la campanella si aggiorna.
  useEffect(() => {
    const onChange = () => void reload();
    window.addEventListener(CHAT_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CHAT_CHANGED_EVENT, onChange);
  }, []);

  useRealtimeInserts("notifications", () => void reload(), { filter: `user_id=eq.${userId}` });

  function markRead(ids: string[] | null) {
    setList((current) => ({
      items: current.items.map((item) =>
        ids === null || ids.includes(item.id) ? { ...item, read: true } : item,
      ),
      unread:
        ids === null
          ? 0
          : Math.max(
              0,
              current.unread -
                current.items.filter((item) => ids.includes(item.id) && !item.read).length,
            ),
    }));
    startTransition(async () => {
      await markNotificationsReadAction(ids);
    });
  }

  const label = list.unread > 0 ? t("labelUnread", { count: list.unread }) : t("label");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative size-11 shrink-0 rounded-[14px] bg-card"
          aria-label={label}
        >
          <Bell aria-hidden className="size-5" />
          {list.unread > 0 ? (
            <span
              aria-hidden
              className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-xs font-bold text-primary-foreground"
            >
              {list.unread > 9 ? "9+" : list.unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-1">
        <div className="flex items-center justify-between gap-2 pl-2">
          <DropdownMenuLabel className="px-0 text-base font-semibold">
            {t("title")}
          </DropdownMenuLabel>
          {list.unread > 0 ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 text-sm"
              disabled={pending}
              onClick={() => markRead(null)}
            >
              {t("markAll")}
            </Button>
          ) : null}
        </div>
        <DropdownMenuSeparator />
        {list.items.length ? (
          <div className="flex max-h-96 flex-col overflow-y-auto">
            {list.items.map((item) => {
              const Icon = ICONS[item.type];
              return (
                <DropdownMenuItem key={item.id} asChild className="min-h-11 items-start gap-3 py-2">
                  <Link href={item.href} onClick={() => !item.read && markRead([item.id])}>
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                        item.read ? "bg-muted" : "bg-secondary",
                      )}
                    >
                      <Icon className="size-4 text-brand" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={cn("text-sm", !item.read && "font-semibold")}>
                        {item.subject &&
                        (item.type === "new_video" || item.type === "module_unlocked")
                          ? t(`typeWithModule.${enumKey(item.type)}`, { module: item.subject })
                          : t(`type.${enumKey(item.type)}`)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        <PostTime value={item.createdAt} />
                        {item.read ? null : <span className="sr-only">{` · ${t("unread")}`}</span>}
                      </span>
                    </span>
                    {item.read ? null : (
                      <span
                        aria-hidden
                        className="mt-2 size-2.5 shrink-0 rounded-full bg-primary"
                      />
                    )}
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </div>
        ) : (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
