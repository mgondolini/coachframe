"use client";

import { useTranslations } from "next-intl";

import type { ChatSummary } from "@/server/services/chat.service";

/** Nome di una chat: il titolo, o la persona; per le chat coach anche i temi (ST-05). */
export function useChatName() {
  const t = useTranslations("chat");
  return (chat: Pick<ChatSummary, "type" | "name" | "topics">) => {
    const name = chat.name ?? t("deletedAccount");
    return chat.type === "coach" && chat.topics.length > 0
      ? t("withTopics", { name, topics: chat.topics.join(", ") })
      : name;
  };
}
