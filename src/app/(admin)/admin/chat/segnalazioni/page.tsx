import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ConversationSkeleton } from "@/features/chat/chat-layout";
import { ChatReportsContent } from "@/features/chat/chat-reports-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("chatReports") };
}

/** Segnalazioni delle chat (C-06), solo per lo staff. */
export default function ChatReportsPage() {
  return (
    <Suspense fallback={<ConversationSkeleton />}>
      <ChatReportsContent />
    </Suspense>
  );
}
