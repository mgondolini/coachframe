import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { UserAvatar } from "@/components/user-avatar";
import { getMyMentions } from "@/server/services/posts.service";

import { PostTime } from "./post-time";

/** "Ti hanno menzionato" (B-05): su desktop, accanto alla bacheca. */
export async function MentionsPanel({ basePath }: { basePath: string }) {
  const [mentions, t, tc] = await Promise.all([
    getMyMentions(),
    getTranslations("board.mentionsPanel"),
    getTranslations("common"),
  ]);
  return (
    <section aria-labelledby="ti-hanno-menzionato" className="flex flex-col gap-3">
      <h2 id="ti-hanno-menzionato" className="px-1 text-base font-semibold">
        {t("title")}
      </h2>
      <div className="rounded-[20px] border bg-card p-2">
        {mentions.length ? (
          <ul className="flex flex-col">
            {mentions.map((mention) => {
              const name = mention.author.name || tc("unnamed");
              const href = `${basePath}/post/${mention.postId}${mention.commentId ? `?commento=${mention.commentId}` : ""}`;
              return (
                <li key={mention.id}>
                  <Link
                    href={href}
                    className="flex min-h-11 gap-2.5 rounded-[14px] p-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <UserAvatar
                      name={name}
                      imageUrl={mention.author.avatarUrl}
                      className="size-8 shrink-0"
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm leading-5">
                        {t.rich(mention.commentId ? "inComment" : "inPost", {
                          name,
                          b: (chunks) => <b className="font-semibold">{chunks}</b>,
                        })}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        <PostTime value={mention.createdAt} />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-2 text-sm text-muted-foreground">{t("empty")}</p>
        )}
      </div>
    </section>
  );
}
