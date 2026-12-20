import Link from "next/link";
import { useTranslations } from "next-intl";

import { TopicBadge } from "@/components/topic-badge";
import { UserAvatar } from "@/components/user-avatar";
import { PostTime } from "@/features/board/post-time";
import type { FeedPost } from "@/server/services/posts.service";

/** Home del cliente (H-01): "Ultimi post della bacheca". */
export function HomeBoard({ posts }: { posts: FeedPost[] }) {
  const t = useTranslations("home.client");
  const tc = useTranslations("common");
  return (
    <section aria-labelledby="ultimi-post" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ultimi-post" className="text-lg font-semibold text-foreground">
          {t("latestPosts")}
        </h2>
        <Link
          href="/app/bacheca"
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          {t("goToBoard")}
        </Link>
      </div>
      {posts.length ? (
        <ul className="flex flex-col rounded-[20px] border bg-card px-2 py-1">
          {posts.map((post, index) => {
            const name = post.author.name || tc("unnamed");
            const [topic] = post.topics;
            return (
              <li key={post.id} className={index > 0 ? "border-t" : undefined}>
                <Link
                  href={`/app/bacheca/post/${post.id}`}
                  className="my-1 flex gap-3 rounded-[14px] p-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <UserAvatar
                    name={name}
                    imageUrl={post.author.avatarUrl}
                    className="size-9 shrink-0"
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{name}</span>
                      {topic ? (
                        <TopicBadge
                          name={topic.name}
                          color={topic.color}
                          className="font-semibold"
                        />
                      ) : null}
                    </span>
                    <span className="line-clamp-2 text-base leading-6 break-words">
                      {post.body}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t("postMeta", { count: post.commentCount })}
                      {" · "}
                      <PostTime value={post.createdAt} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[20px] border bg-card p-4 text-base text-muted-foreground">
          {t("noPosts")}
        </p>
      )}
    </section>
  );
}
