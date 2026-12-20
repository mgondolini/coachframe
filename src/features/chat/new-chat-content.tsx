import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { canStartChats, searchPeople } from "@/server/services/chat.service";

import { NewChat } from "./new-chat";

/** "Nuova chat" (C-01): le persone arrivano dal server, la ricerca filtra per nome. */
export async function NewChatContent({
  roles,
  basePath,
}: {
  roles: readonly Role[];
  basePath: string;
}) {
  await requireUser(roles);
  const [canStart, people] = await Promise.all([canStartChats(), searchPeople("")]);
  return <NewChat basePath={basePath} canStart={canStart} initial={people} />;
}
