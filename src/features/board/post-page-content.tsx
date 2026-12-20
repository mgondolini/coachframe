import { ArrowLeft, MessagesSquare } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/empty-state";
import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getPostPage } from "@/server/services/posts.service";
import { getAvatarUrl } from "@/server/services/profile.service";
import { postIdSchema } from "@/server/validation/posts.schema";

import { SinglePost } from "./single-post";

type PostPageContentProps = {
  roles: readonly Role[];
  basePath: string;
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Un post con tutti i commenti: lo apre il link di una notifica o di una menzione. */
export async function PostPageContent({
  roles,
  basePath,
  params,
  searchParams,
}: PostPageContentProps) {
  const user = await requireUser(roles);
  const [{ id }, { commento }, t] = await Promise.all([
    params,
    searchParams,
    getTranslations("board.postPage"),
  ]);
  const postId = postIdSchema.safeParse(id);
  const [page, avatarUrl] = await Promise.all([
    postId.success ? getPostPage(user, postId.data) : null,
    getAvatarUrl(user),
  ]);
  const highlight = typeof commento === "string" ? commento : null;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link
        href={basePath}
        className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-brand underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t("back")}
      </Link>
      {page?.post ? (
        <SinglePost
          post={page.post}
          basePath={basePath}
          isStaff={page.isStaff}
          canPost={page.canPost}
          topics={page.topics.map(({ id: topicId, name, color }) => ({ id: topicId, name, color }))}
          viewer={{ name: `${user.firstName} ${user.lastName}`.trim(), avatarUrl }}
          highlightCommentId={highlight}
        />
      ) : (
        <EmptyState
          icon={MessagesSquare}
          title={t("notFoundTitle")}
          description={t("notFoundDescription")}
        />
      )}
    </div>
  );
}
