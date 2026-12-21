import { ChatLayout } from "@/features/chat/chat-layout";
import { STAFF_ROLES } from "@/lib/constants";

/** Chat (C-01…C-05): elenco e conversazione affiancati su desktop, due pagine su smartphone. */
export default function ChatAreaLayout({ children }: LayoutProps<"/admin/chat">) {
  return (
    <ChatLayout roles={STAFF_ROLES} basePath="/admin/chat">
      {children}
    </ChatLayout>
  );
}
