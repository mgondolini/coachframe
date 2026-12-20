import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ChatIndex } from "@/features/chat/chat-index";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("chat") };
}

/** /chat: su smartphone c'è solo l'elenco; su desktop, a destra, l'invito a scegliere. */
export default function ChatPage() {
  return <ChatIndex />;
}
