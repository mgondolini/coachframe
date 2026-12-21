import { z } from "zod";

import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getConversation } from "@/server/services/chat.service";

import { ChatNotFound } from "./chat-not-found";
import { ConversationView } from "./conversation-view";

type ConversationContentProps = {
  roles: readonly Role[];
  basePath: string;
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Conversazione dal server; ?bozza= mette un messaggio già scritto nel campo. */
export async function ConversationContent({
  roles,
  basePath,
  params,
  searchParams,
}: ConversationContentProps) {
  const user = await requireUser(roles);
  const [{ id }, { bozza }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) return <ChatNotFound basePath={basePath} />;
  const conversation = await getConversation(user, id);
  if (!conversation) return <ChatNotFound basePath={basePath} />;
  return (
    <ConversationView
      key={id}
      conversation={conversation}
      basePath={basePath}
      draft={typeof bozza === "string" ? bozza.slice(0, 2000) : undefined}
    />
  );
}
