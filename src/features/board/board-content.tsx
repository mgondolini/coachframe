import { Eye, MessagesSquare } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/empty-state";
import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getBoard } from "@/server/services/posts.service";
import { getAvatarUrl } from "@/server/services/profile.service";

import { BoardClient } from "./board-client";
import { MentionsPanel } from "./mentions-panel";
import { TopicFilterChips, TopicFilterColumn } from "./topic-filters";

type BoardContentProps = {
  roles: readonly Role[];
  basePath: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Bacheca, uguale per clienti e staff (B-01…B-07): filtri, composer, elenco. */
export async function BoardContent({ roles, basePath, searchParams }: BoardContentProps) {
  const user = await requireUser(roles);
  const { tema } = await searchParams;
  const [board, avatarUrl, t, format] = await Promise.all([
    getBoard(user, typeof tema === "string" ? tema : undefined),
    getAvatarUrl(user),
    getTranslations("board"),
    getFormatter(),
  ]);
  const selectedId = board.selected?.id ?? null;
  const empty = board.pinned.length === 0 && board.page.posts.length === 0;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,45rem)]">
      <div className="sticky top-6 hidden flex-col gap-6 lg:flex">
        <TopicFilterColumn topics={board.filters} selectedId={selectedId} basePath={basePath} />
        {board.canRead ? <MentionsPanel basePath={basePath} /> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <TopicFilterChips topics={board.filters} selectedId={selectedId} basePath={basePath} />
        {!board.canPost && !board.isStaff ? (
          <p className="flex items-start gap-3 rounded-[20px] border border-brand/20 bg-secondary px-4 py-3 text-base text-foreground">
            <Eye aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            {board.readUntil
              ? t("readOnlyUntil", { date: format.dateTime(new Date(board.readUntil), "day") })
              : t("readOnly")}
          </p>
        ) : null}
        <BoardClient
          board={board}
          topicId={selectedId}
          basePath={basePath}
          author={{ name: `${user.firstName} ${user.lastName}`.trim(), avatarUrl }}
        />
        {empty ? (
          <EmptyState
            icon={MessagesSquare}
            title={board.selected ? t("emptyTopicTitle") : t("emptyTitle")}
            description={
              board.selected
                ? t("emptyTopicDescription", { name: board.selected.name })
                : board.canPost
                  ? t("emptyDescription")
                  : undefined
            }
          />
        ) : null}
      </div>
    </div>
  );
}
