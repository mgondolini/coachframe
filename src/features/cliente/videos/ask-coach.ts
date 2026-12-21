import "server-only";

import { pickCoachChat } from "@/lib/coach-contact";
import type { CurrentUser } from "@/server/services/auth.service";
import { listOpenCoachChats } from "@/server/services/chat.service";

/**
 * Link "Chiedi come sbloccarlo" per ogni modulo (V-03): apre la chat con il coach di
 * riferimento del tema del modulo, con il messaggio già scritto. Senza tema, se i coach di
 * riferimento sono più di uno si sceglie prima a chi scrivere. null senza chat coach aperte.
 */
export async function askCoachLinks(
  user: CurrentUser,
): Promise<(module: string, topicId: string | null) => string | null> {
  const chats = await listOpenCoachChats(user);
  return (module, topicId) => {
    const choice = pickCoachChat(chats, topicId);
    if (!choice) return null;
    const params = new URLSearchParams({ modulo: module });
    if (choice.kind === "coach") params.set("coach", choice.coachId);
    return `/app/chat/coach?${params.toString()}`;
  };
}
