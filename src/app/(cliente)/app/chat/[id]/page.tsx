import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ConversationSkeleton } from "@/features/chat/chat-layout";
import { ConversationContent } from "@/features/chat/conversation-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("chat") };
}

/** Una conversazione: solo per chi ne è membro (S-05). */
export default function ConversationPage({ params, searchParams }: PageProps<"/app/chat/[id]">) {
  return (
    <Suspense fallback={<ConversationSkeleton />}>
      <ConversationContent
        roles={["client"]}
        basePath="/app/chat"
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
