import { useTranslations } from "next-intl";
import { type ReactNode, Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import type { Role } from "@/lib/constants";

import { ChatListPanel } from "./chat-list-panel";
import { ChatSplit } from "./chat-split";

type ChatLayoutProps = { roles: readonly Role[]; basePath: string; children: ReactNode };

/** Layout della Chat, uguale per clienti e staff: elenco delle chat e conversazione. */
export function ChatLayout({ roles, basePath, children }: ChatLayoutProps) {
  const t = useTranslations("chat");
  return (
    <ChatSplit
      header={<PageHeader title={t("title")} />}
      list={
        <Suspense fallback={<ChatListSkeleton />}>
          <ChatListPanel roles={roles} basePath={basePath} />
        </Suspense>
      }
    >
      {children}
    </ChatSplit>
  );
}

export function ChatListSkeleton() {
  return (
    <div className="flex flex-col gap-3 p-3" aria-hidden>
      <Skeleton className="h-11 w-full rounded-[14px]" />
      <Skeleton className="h-11 w-full rounded-[14px]" />
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 p-2">
          <Skeleton className="size-11 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ConversationSkeleton() {
  return (
    <div className="flex flex-1 flex-col" aria-hidden>
      <div className="flex items-center gap-3 border-b bg-card px-4 py-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex flex-1 flex-col justify-end gap-3 p-4">
        <Skeleton className="h-10 w-1/2 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-1/3 rounded-2xl" />
        <Skeleton className="h-10 w-2/5 rounded-2xl" />
      </div>
      <div className="border-t bg-card p-3">
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    </div>
  );
}
