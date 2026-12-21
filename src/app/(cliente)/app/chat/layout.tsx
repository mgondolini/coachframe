import { ChatLayout } from "@/features/chat/chat-layout";

/** Chat (C-01…C-05): elenco e conversazione affiancati su desktop, due pagine su smartphone. */
export default function ChatAreaLayout({ children }: LayoutProps<"/app/chat">) {
  return (
    <ChatLayout roles={["client"]} basePath="/app/chat">
      {children}
    </ChatLayout>
  );
}
