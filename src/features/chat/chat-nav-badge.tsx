import { Suspense } from "react";

import type { NavItem } from "@/components/layout/nav-types";
import { getUnreadCount } from "@/server/services/chat.service";

import { ChatUnreadBadge } from "./chat-unread-badge";

/** Badge della voce Chat: il numero arriva dal server, poi si aggiorna in tempo reale. */
async function ChatNavBadge() {
  return <ChatUnreadBadge initial={await getUnreadCount()} />;
}

/** Aggiunge alla voce Chat del menu il badge dei messaggi da leggere (C-05, H-02). */
export function withChatBadge(items: NavItem[], chatHref: string): NavItem[] {
  return items.map((item) =>
    item.href === chatHref
      ? {
          ...item,
          badge: (
            <Suspense fallback={null}>
              <ChatNavBadge />
            </Suspense>
          ),
        }
      : item,
  );
}
