import { Megaphone, Users } from "lucide-react";

import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import type { ChatSummary } from "@/server/services/chat.service";

/** Foto dell'altra persona; per gruppi e annunci un'icona. Decorativa: il nome è accanto. */
export function ChatAvatar({
  chat,
  className,
}: {
  chat: Pick<ChatSummary, "type" | "name" | "avatarUrl">;
  className?: string;
}) {
  if (chat.type === "group" || chat.type === "announcements") {
    const Icon = chat.type === "group" ? Users : Megaphone;
    return (
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          chat.type === "group" ? "bg-peach" : "bg-aqua",
          className,
        )}
      >
        <Icon className="size-5 text-foreground" />
      </span>
    );
  }
  return (
    <UserAvatar
      name={chat.name ?? ""}
      imageUrl={chat.avatarUrl}
      className={cn("size-11", className)}
    />
  );
}
