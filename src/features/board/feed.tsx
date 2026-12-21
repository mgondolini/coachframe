"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import type { FeedCursor } from "@/lib/board";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { useRealtimeInserts } from "@/lib/supabase/realtime";
import {
  loadCommentAction,
  loadFeedPageAction,
  loadPostAction,
} from "@/server/actions/posts.actions";
import type { FeedComment, FeedPage, FeedPost } from "@/server/services/posts.service";

import type { Viewer } from "./comments";
import { PostCard } from "./post-card";
import type { PickerTopic } from "./topic-picker";

type FeedProps = {
  pinned: FeedPost[];
  page: FeedPage;
  topicId: string | null;
  basePath: string;
  isStaff: boolean;
  canPost: boolean;
  topics: PickerTopic[];
  viewer: Viewer;
};

/**
 * Elenco della bacheca (B-03): i fissati in cima, poi i post dal più recente. La prima pagina
 * arriva dal server; le altre, 10 alla volta, quando il fondo dell'elenco entra in vista.
 * Le pagine caricate qui si aggiornano da sole quando si modifica o elimina un post.
 * Nuovi post e commenti arrivano in tempo reale (B-04): i post in cima, se sono del tema
 * scelto; i commenti sotto il loro post.
 */
export function Feed({
  pinned,
  page,
  topicId,
  basePath,
  isStaff,
  canPost,
  topics,
  viewer,
}: FeedProps) {
  const t = useTranslations("board.feed");
  const errorText = useErrorText();
  const [more, setMore] = useState<FeedPost[]>([]);
  const [fresh, setFresh] = useState<FeedPost[]>([]);
  const [incoming, setIncoming] = useState<Record<string, FeedComment[]>>({});
  // undefined finché non si carica nulla qui: vale il cursore della prima pagina del server.
  const [loadedCursor, setCursor] = useState<FeedCursor | null | undefined>(undefined);
  const cursor = loadedCursor === undefined ? page.cursor : loadedCursor;
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);

  const pinnedIds = new Set(pinned.map((post) => post.id));
  const firstIds = new Set(page.posts.map((post) => post.id));
  const posts = [
    ...fresh.filter((post) => !firstIds.has(post.id) && !pinnedIds.has(post.id)),
    ...page.posts,
    ...more.filter((post) => !firstIds.has(post.id) && !pinnedIds.has(post.id)),
  ];
  const knownIds = new Set([...pinnedIds, ...posts.map((post) => post.id)]);

  useRealtimeInserts("posts", async (row) => {
    const id = typeof row.id === "string" ? row.id : null;
    if (!id || knownIds.has(id)) return;
    const result = await loadPostAction(id);
    const post = result.ok ? result.data : null;
    if (!post || post.pinned) return;
    if (topicId && !post.topics.some((topic) => topic.id === topicId)) return;
    setFresh((current) => [post, ...current.filter((x) => x.id !== post.id)]);
  });

  useRealtimeInserts("comments", async (row) => {
    const id = typeof row.id === "string" ? row.id : null;
    const postId = typeof row.post_id === "string" ? row.post_id : null;
    if (!id || !postId || !knownIds.has(postId)) return;
    if (incoming[postId]?.some((comment) => comment.id === id)) return;
    const result = await loadCommentAction(id);
    const comment = result.ok ? result.data : null;
    if (!comment) return;
    setIncoming((current) => ({
      ...current,
      [postId]: [...(current[postId] ?? []).filter((x) => x.id !== id), comment],
    }));
  });

  function loadMore() {
    if (!cursor || loading) return;
    setError(null);
    startLoading(async () => {
      const result = await loadFeedPageAction({ topicId, cursor, limit: FEED_PAGE_SIZE });
      if (!result.ok) return setError(errorText(result.error) ?? null);
      setMore((current) => [...current, ...result.data.posts]);
      setCursor(result.data.cursor);
    });
  }

  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !cursor || error) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMoreRef.current();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, error]);

  function removed(id: string) {
    setMore((current) => current.filter((post) => post.id !== id));
    setFresh((current) => current.filter((post) => post.id !== id));
  }

  function changed(id: string, values: Partial<FeedPost>) {
    const update = (current: FeedPost[]) =>
      values.pinned
        ? current.filter((post) => post.id !== id)
        : current.map((post) => (post.id === id ? { ...post, ...values } : post));
    setMore(update);
    setFresh(update);
  }

  const card = (post: FeedPost) => (
    <li key={post.id}>
      <PostCard
        post={post}
        basePath={basePath}
        isStaff={isStaff}
        canPost={canPost}
        topics={topics}
        viewer={viewer}
        incomingComments={incoming[post.id]}
        onRemoved={removed}
        onChanged={changed}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      {pinned.length ? (
        <section aria-labelledby="post-fissati">
          <h2 id="post-fissati" className="sr-only">
            {t("pinnedHeading")}
          </h2>
          <ul className="flex flex-col gap-4">{pinned.map(card)}</ul>
        </section>
      ) : null}
      <section aria-labelledby="post-recenti" aria-busy={loading}>
        <h2 id="post-recenti" className="sr-only">
          {t("latestHeading")}
        </h2>
        <ul className="flex flex-col gap-4">{posts.map(card)}</ul>
      </section>
      <div ref={sentinel} className="flex min-h-11 items-center justify-center">
        {error ? (
          <div className="flex flex-col items-center gap-2" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={loadMore}>
              {t("retry")}
            </Button>
          </div>
        ) : cursor ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"
          >
            <span
              aria-hidden
              className="size-4 animate-spin rounded-full border-2 border-border border-t-primary"
            />
            {t("loadingMore")}
          </p>
        ) : posts.length + pinned.length > 0 ? (
          <p className="text-sm text-muted-foreground">{t("end")}</p>
        ) : null}
      </div>
    </div>
  );
}
