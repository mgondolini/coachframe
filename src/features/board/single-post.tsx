"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useRealtimeInserts } from "@/lib/supabase/realtime";
import { loadCommentAction } from "@/server/actions/posts.actions";
import type { FeedComment, FeedPost } from "@/server/services/posts.service";

import type { Viewer } from "./comments";
import { PostCard } from "./post-card";
import type { PickerTopic } from "./topic-picker";

type SinglePostProps = {
  post: FeedPost;
  basePath: string;
  isStaff: boolean;
  canPost: boolean;
  topics: PickerTopic[];
  viewer: Viewer;
  highlightCommentId: string | null;
};

/** Pagina del post: tutti i commenti, e i nuovi in tempo reale (B-04). */
export function SinglePost({ post: initial, basePath, ...props }: SinglePostProps) {
  const router = useRouter();
  const [post, setPost] = useState(initial);
  const [incoming, setIncoming] = useState<FeedComment[]>([]);

  useRealtimeInserts(
    "comments",
    async (row) => {
      const id = typeof row.id === "string" ? row.id : null;
      if (!id || incoming.some((comment) => comment.id === id)) return;
      const result = await loadCommentAction(id);
      const comment = result.ok ? result.data : null;
      if (comment) setIncoming((current) => [...current.filter((x) => x.id !== id), comment]);
    },
    { filter: `post_id=eq.${initial.id}` },
  );

  return (
    <PostCard
      {...props}
      post={post}
      basePath={basePath}
      allComments
      incomingComments={incoming}
      onRemoved={() => router.push(basePath)}
      onChanged={(_, values) => setPost((current) => ({ ...current, ...values }))}
    />
  );
}
