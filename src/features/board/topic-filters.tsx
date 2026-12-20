import Link from "next/link";
import { useTranslations } from "next-intl";

import { topicColorClass } from "@/components/topic-badge";
import { cn } from "@/lib/utils";
import type { BoardTopic } from "@/server/services/posts.service";

type TopicFiltersProps = {
  topics: BoardTopic[];
  selectedId: string | null;
  basePath: string;
};

function href(basePath: string, topic: BoardTopic | null) {
  return topic ? `${basePath}?tema=${topic.slug}` : basePath;
}

/** Filtri per tema senza # (B-02): colonna con i conteggi su desktop. */
export function TopicFilterColumn({ topics, selectedId, basePath }: TopicFiltersProps) {
  const t = useTranslations("board.filters");
  const items: (BoardTopic | null)[] = [null, ...topics];
  return (
    <nav
      aria-label={t("label")}
      className="sticky top-6 hidden flex-col gap-0.5 rounded-[20px] border bg-card p-3 lg:flex"
    >
      <span className="px-3 pt-1.5 pb-2 text-sm font-bold text-muted-foreground">
        {t("heading")}
      </span>
      {items.map((topic) => {
        const active = (topic?.id ?? null) === selectedId;
        return (
          <Link
            key={topic?.id ?? "tutti"}
            href={href(basePath, topic)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-base text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "bg-secondary font-bold" : "font-medium",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-3 shrink-0 rounded-full",
                topic ? topicColorClass(topic.color) : "bg-brand",
                topic && "ring-1 ring-foreground/20",
              )}
            />
            <span className="min-w-0 flex-1 break-words">{topic ? topic.name : t("all")}</span>
            {topic ? (
              <span className="text-sm font-medium text-muted-foreground">
                <span className="sr-only">{t("countLabel", { count: topic.posts })}</span>
                <span aria-hidden>{topic.posts}</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Filtri per tema a chip, in alto su smartphone e tablet (B-02). */
export function TopicFilterChips({ topics, selectedId, basePath }: TopicFiltersProps) {
  const t = useTranslations("board.filters");
  const items: (BoardTopic | null)[] = [null, ...topics];
  return (
    <nav aria-label={t("label")} className="-mx-4 overflow-x-auto px-4 lg:hidden">
      <ul className="flex w-max gap-2 pb-1">
        {items.map((topic) => {
          const active = (topic?.id ?? null) === selectedId;
          return (
            <li key={topic?.id ?? "tutti"}>
              <Link
                href={href(basePath, topic)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? cn(topic ? topicColorClass(topic.color) : "bg-secondary", "border-foreground")
                    : "border-border bg-card",
                )}
              >
                {topic ? topic.name : t("all")}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
