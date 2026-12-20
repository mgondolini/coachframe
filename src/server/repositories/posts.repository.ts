import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Post della bacheca (B-01…B-07, S-04). La lettura passa dalla RLS (chi legge e fino a quando);
 * le scritture solo dalle funzioni del database, che controllano autore, staff e temi.
 */

export type PostRow = {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  pinnedAt: string | null;
  authorFirstName: string | null;
  authorLastName: string | null;
  authorAvatarPath: string | null;
  authorIsStaff: boolean;
  topicIds: string[];
};

export type FeedQuery = {
  topicId: string | null;
  pinned: boolean;
  before?: { createdAt: string; id: string } | null;
  limit: number;
};

export async function listFeedPosts(query: FeedQuery): Promise<PostRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("feed_posts", {
    // La funzione accetta null: il tipo generato non lo sa.
    p_topic_id: query.topicId as string,
    p_pinned: query.pinned,
    p_before_at: query.before?.createdAt as string,
    p_before_id: query.before?.id as string,
    p_limit: query.limit,
  });
  if (error) throw new Error(`Lettura della bacheca non riuscita: ${error.message}`);
  // Le colonne possono essere null (autore senza profilo leggibile): il tipo generato non lo sa.
  return (data ?? []).map((row) => ({
    id: row.id,
    authorId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? null,
    pinnedAt: row.pinned_at ?? null,
    authorFirstName: row.author_first_name ?? null,
    authorLastName: row.author_last_name ?? null,
    authorAvatarPath: row.author_avatar_path ?? null,
    authorIsStaff: row.author_is_staff,
    topicIds: row.topic_ids ?? [],
  }));
}

export type BoardAccessRow = { canPost: boolean; canRead: boolean; readUntil: string | null };

export async function getBoardAccess(): Promise<BoardAccessRow> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_board_access").single();
  if (error) throw new Error(`Lettura dei permessi della bacheca non riuscita: ${error.message}`);
  return { canPost: data.can_post, canRead: data.can_read, readUntil: data.read_until ?? null };
}

export type PostWriteResult =
  | { ok: true }
  | { ok: false; reason: "not_allowed" | "not_found" | "invalid_topics" | "topic_unavailable" };

type DbError = { code: string; message: string; hint?: string | null };

function writeError(error: DbError, what: string): Extract<PostWriteResult, { ok: false }> {
  switch (error.code) {
    case "42501":
      return { ok: false, reason: "not_allowed" };
    case "P0002":
      return { ok: false, reason: error.hint === "topic" ? "topic_unavailable" : "not_found" };
    case "23514":
      return { ok: false, reason: "invalid_topics" };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

export async function createPost(body: string, topicIds: string[]): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_post", { p_body: body, p_topic_ids: topicIds });
  return error ? writeError(error, "Pubblicazione del post") : { ok: true };
}

export async function updatePost(
  postId: string,
  body: string,
  topicIds: string[],
): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_post", {
    p_post_id: postId,
    p_body: body,
    p_topic_ids: topicIds,
  });
  return error ? writeError(error, "Modifica del post") : { ok: true };
}

export async function deletePost(postId: string): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_post", { p_post_id: postId });
  return error ? writeError(error, "Eliminazione del post") : { ok: true };
}

export async function setPostPinned(postId: string, pinned: boolean): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_post_pinned", { p_post_id: postId, p_pinned: pinned });
  return error ? writeError(error, "Post fissato") : { ok: true };
}

export async function setPostTopics(postId: string, topicIds: string[]): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_post_topics", {
    p_post_id: postId,
    p_topic_ids: topicIds,
  });
  return error ? writeError(error, "Correzione dei temi") : { ok: true };
}
