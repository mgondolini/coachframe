import { Megaphone, Users } from "lucide-react";

import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import type { ChatSummary } from "@/server/services/chat.service";

/** Foto dell'altra persona; per gruppi e annunci un'icona. Decorativa: il nome è accanto. */
export function ChatAvatar({
  chat,
  online = false,
  className,
}: {
  chat: Pick<ChatSummary, "type" | "name" | "avatarUrl">;
  /** Pallino dell'indicatore online (C-04); il testo "online" è accanto, per chi non vede. */
  online?: boolean;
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
    <span className="relative flex shrink-0">
      <UserAvatar
        name={chat.name ?? ""}
        imageUrl={chat.avatarUrl}
        className={cn("size-11", className)}
      />
      {online ? (
        <span
          aria-hidden
          data-online
          className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-card bg-primary"
        />
      ) : null}
    </span>
  );
}
