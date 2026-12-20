"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import type { FeedCursor } from "@/lib/board";
import { FEED_PAGE_SIZE } from "@/lib/constants";
import { loadFeedPageAction } from "@/server/actions/posts.actions";
import type { FeedPage, FeedPost } from "@/server/services/posts.service";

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
};

/**
 * Elenco della bacheca (B-03): i fissati in cima, poi i post dal più recente. La prima pagina
 * arriva dal server; le altre, 10 alla volta, quando il fondo dell'elenco entra in vista.
 * Le pagine caricate qui si aggiornano da sole quando si modifica o elimina un post.
 */
export function Feed({ pinned, page, topicId, basePath, isStaff, canPost, topics }: FeedProps) {
  const t = useTranslations("board.feed");
  const errorText = useErrorText();
  const [more, setMore] = useState<FeedPost[]>([]);
  // undefined finché non si carica nulla qui: vale il cursore della prima pagina del server.
  const [loadedCursor, setCursor] = useState<FeedCursor | null | undefined>(undefined);
  const cursor = loadedCursor === undefined ? page.cursor : loadedCursor;
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);

  const pinnedIds = new Set(pinned.map((post) => post.id));
  const firstIds = new Set(page.posts.map((post) => post.id));
  const posts = [
    ...page.posts,
    ...more.filter((post) => !firstIds.has(post.id) && !pinnedIds.has(post.id)),
  ];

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
  }

  function changed(id: string, values: Partial<FeedPost>) {
    setMore((current) =>
      values.pinned
        ? current.filter((post) => post.id !== id)
        : current.map((post) => (post.id === id ? { ...post, ...values } : post)),
    );
  }

  const card = (post: FeedPost) => (
    <li key={post.id}>
      <PostCard
        post={post}
        basePath={basePath}
        isStaff={isStaff}
        canPost={canPost}
        topics={topics}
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
