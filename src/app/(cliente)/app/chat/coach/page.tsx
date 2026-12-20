import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AskCoachContent } from "@/features/chat/ask-coach-content";
import { ConversationSkeleton } from "@/features/chat/chat-layout";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("chatAskCoach") };
}

/** "Chiedi come sbloccarlo" (V-03): ?coach= e ?modulo= arrivano dalla pagina dei video. */
export default function AskCoachPage({ searchParams }: PageProps<"/app/chat/coach">) {
  return (
    <Suspense fallback={<ConversationSkeleton />}>
      <AskCoachContent searchParams={searchParams} />
    </Suspense>
  );
}
