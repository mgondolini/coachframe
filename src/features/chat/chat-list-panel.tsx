import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getChatList } from "@/server/services/chat.service";

import { ChatList } from "./chat-list";

/** Elenco delle chat dal server; poi si aggiorna da solo (C-05). */
export async function ChatListPanel({
  roles,
  basePath,
}: {
  roles: readonly Role[];
  basePath: string;
}) {
  const user = await requireUser(roles);
  const list = await getChatList(user);
  return <ChatList initial={list} basePath={basePath} />;
}
