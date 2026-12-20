import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { listChatReports } from "@/server/services/chat.service";

import { ChatReports } from "./chat-reports";

/** Segnalazioni delle chat per lo staff (C-06). */
export async function ChatReportsContent() {
  await requireUser(STAFF_ROLES);
  const reports = await listChatReports();
  return <ChatReports reports={reports} />;
}
