"use client";

import { FileText } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import type { ChatAttachment, ChatMessage } from "@/server/services/chat.service";

type MessageItemProps = {
  message: ChatMessage;
  /** Nei gruppi si mostrano nome e foto di chi scrive. */
  showSender: boolean;
  /** Ultimo proprio messaggio letto dall'altra persona: spunta "Letto" (C-04). */
  read?: boolean;
};

/** Un messaggio: i propri a destra, gli altri a sinistra, con ora e allegato. */
export function MessageItem({ message, showSender, read = false }: MessageItemProps) {
  const t = useTranslations("chat");
  const format = useFormatter();
  const senderName = message.sender.name ?? t("deletedAccount");
  return (
    <li className={cn("flex gap-2", message.mine ? "justify-end" : "justify-start")}>
      {showSender && !message.mine ? (
        <UserAvatar
          name={senderName}
          imageUrl={message.sender.avatarUrl}
          className="mt-5 size-8 shrink-0"
        />
      ) : null}
      <div
        className={cn(
          "flex max-w-[80%] flex-col gap-1 lg:max-w-[65%]",
          message.mine ? "items-end" : "items-start",
        )}
      >
        {showSender && !message.mine ? (
          <span className="px-1 text-xs font-semibold text-muted-foreground">{senderName}</span>
        ) : null}
        <div
          className={cn(
            "flex flex-col gap-2 px-3.5 py-2.5 text-base wrap-anywhere whitespace-pre-wrap",
            message.mine
              ? "rounded-[18px_18px_4px_18px] bg-chat-mine"
              : "rounded-[18px_18px_18px_4px] border bg-card",
          )}
        >
          {message.attachment ? <Attachment attachment={message.attachment} /> : null}
          {message.body ? <p>{message.body}</p> : null}
        </div>
        <time
          dateTime={message.createdAt}
          suppressHydrationWarning
          className="px-1 text-xs text-muted-foreground"
        >
          {read
            ? t("conversation.read", {
                time: format.dateTime(new Date(message.createdAt), "time"),
              })
            : format.dateTime(new Date(message.createdAt), "time")}
        </time>
      </div>
    </li>
  );
}

function Attachment({ attachment }: { attachment: ChatAttachment }) {
  const t = useTranslations("chat.conversation");
  if (!attachment.url) {
    return <span className="text-sm text-muted-foreground">{t("unavailableAttachment")}</span>;
  }
  if (attachment.isImage) {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noopener noreferrer"
        className="block overflow-hidden rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {/* Link firmato dello storage: next/image non serve per un file privato e temporaneo. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={attachment.url}
          alt={t("imageAlt", { name: attachment.name })}
          className="max-h-64 w-auto max-w-full object-contain"
        />
      </a>
    );
  }
  const kb = attachment.size / 1024;
  const size =
    kb >= 1024
      ? t("sizeMb", { size: Math.round((kb / 1024) * 10) / 10 })
      : t("sizeKb", { size: Math.max(1, Math.round(kb)) });
  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-11 items-center gap-3 rounded-xl border bg-card px-3 py-2 text-foreground no-underline outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <FileText aria-hidden className="size-6 shrink-0 text-brand" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{attachment.name}</span>
        <span className="text-xs text-muted-foreground">{size}</span>
      </span>
    </a>
  );
}
