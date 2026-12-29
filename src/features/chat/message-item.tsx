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
  /** Stessa persona del messaggio prima: sotto i 768 px sta a 4 px, senza nome ripetuto. */
  continued?: boolean;
};

/** Un messaggio: i propri a destra, gli altri a sinistra, con ora e allegato. */
export function MessageItem({
  message,
  showSender,
  read = false,
  continued = false,
}: MessageItemProps) {
  const t = useTranslations("chat");
  const format = useFormatter();
  const senderName = message.sender.name ?? t("deletedAccount");
  return (
    <li
      className={cn(
        "flex gap-2",
        message.mine ? "justify-end" : "justify-start",
        continued ? "max-md:mt-1" : "max-md:mt-3 max-md:first:mt-0",
      )}
    >
      {showSender && !message.mine ? (
        <UserAvatar
          name={senderName}
          imageUrl={message.sender.avatarUrl}
          className={cn("mt-5 size-8 shrink-0", continued && "max-md:invisible")}
        />
      ) : null}
      <div
        className={cn(
          "flex max-w-[80%] flex-col gap-1 lg:max-w-[65%]",
          message.mine ? "items-end" : "items-start",
        )}
      >
        {showSender && !message.mine ? (
          <span
            className={cn(
              "px-1 text-xs font-semibold text-muted-foreground",
              continued && "max-md:hidden",
            )}
          >
            {senderName}
          </span>
        ) : null}
        <div
          className={cn(
            // Sotto i 768 px l'ora sta dentro il fumetto, in basso a destra: spazio in fondo.
            "flex flex-col gap-2 px-3.5 py-2.5 text-base wrap-anywhere whitespace-pre-wrap max-md:pb-6",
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
          className="px-1 text-xs text-muted-foreground max-md:-mt-[1.625rem] max-md:self-end max-md:px-3 max-md:pb-1.5 max-md:text-[0.6875rem]"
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
          className="max-h-64 w-auto max-w-full object-contain max-md:max-w-[min(100%,260px)]"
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
