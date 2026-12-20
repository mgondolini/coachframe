import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ConversationSkeleton } from "@/features/chat/chat-layout";
import { NewChatContent } from "@/features/chat/new-chat-content";
import { STAFF_ROLES } from "@/lib/constants";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("chatNew") };
}

/** "Nuova chat" (C-01). */
export default function NewChatPage() {
  return (
    <Suspense fallback={<ConversationSkeleton />}>
      <NewChatContent roles={STAFF_ROLES} basePath="/admin/chat" />
    </Suspense>
  );
}
