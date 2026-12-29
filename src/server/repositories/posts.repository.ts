import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const IMAGES_BUCKET = "post-images";
const SIGNED_URL_SECONDS = 60 * 60;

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
  likeCount: number;
  liked: boolean;
  commentCount: number;
  mentioned: MentionedRow[];
  /** Documento dell'editor così come è salvato: lo controlla chi lo usa. */
  bodyDoc: Json | null;
  imagePaths: string[];
};

/** Persona menzionata in un testo, con il nome (B-05). */
export type MentionedRow = { id: string; name: string };

function mentionedRows(value: unknown): MentionedRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const { id, name } = item as Record<string, unknown>;
    return typeof id === "string" && typeof name === "string" ? [{ id, name }] : [];
  });
}

export type FeedQuery = {
  topicId: string | null;
  pinned: boolean;
  before?: { createdAt: string; id: string } | null;
  limit: number;
  /** Un solo post: la pagina del post e il tempo reale. */
  postId?: string;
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
    p_post_id: query.postId as string,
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
    likeCount: row.like_count,
    liked: row.liked,
    commentCount: row.comment_count,
    mentioned: mentionedRows(row.mentioned),
    bodyDoc: row.body_doc ?? null,
    imagePaths: row.image_paths ?? [],
  }));
}

export async function getPost(postId: string): Promise<PostRow | null> {
  const [row] = await listFeedPosts({ topicId: null, pinned: false, limit: 1, postId });
  return row ?? null;
}

export type CommentRow = {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  authorFirstName: string | null;
  authorLastName: string | null;
  authorAvatarPath: string | null;
  authorIsStaff: boolean;
  likeCount: number;
  liked: boolean;
  mentioned: MentionedRow[];
};

/**
 * Commenti (B-04): gli ultimi topLimit commenti di ogni post (tutti senza limite) con le loro
 * risposte, dal più vecchio; oppure un commento solo.
 */
export async function listComments(
  query: { postIds: string[]; topLimit?: number } | { commentId: string },
): Promise<CommentRow[]> {
  const supabase = await createSupabaseServerClient();
  const args =
    "commentId" in query
      ? { p_comment_id: query.commentId }
      : { p_post_ids: query.postIds, p_top_limit: query.topLimit };
  const { data, error } = await supabase.rpc("board_comments", args);
  if (error) throw new Error(`Lettura dei commenti non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    postId: row.post_id,
    parentId: row.parent_id ?? null,
    authorId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? null,
    authorFirstName: row.author_first_name ?? null,
    authorLastName: row.author_last_name ?? null,
    authorAvatarPath: row.author_avatar_path ?? null,
    authorIsStaff: row.author_is_staff,
    likeCount: row.like_count,
    liked: row.liked,
    mentioned: mentionedRows(row.mentioned),
  }));
}

export type MentionCandidateRow = {
  id: string;
  firstName: string;
  lastName: string;
  avatarPath: string | null;
  isStaff: boolean;
};

/** Elenco che si apre scrivendo @ (B-05): chi si può menzionare, filtrato per nome. */
export async function listMentionCandidates(query: string): Promise<MentionCandidateRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("mention_candidates", { p_query: query, p_limit: 8 });
  if (error) throw new Error(`Ricerca delle persone non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarPath: row.avatar_path ?? null,
    isStaff: row.is_staff,
  }));
}

export type MyMentionRow = {
  id: string;
  postId: string;
  commentId: string | null;
  createdAt: string;
  authorFirstName: string | null;
  authorLastName: string | null;
  authorAvatarPath: string | null;
};

/** "Ti hanno menzionato" (B-05). */
export async function listMyMentions(limit: number): Promise<MyMentionRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_mentions", { p_limit: limit });
  if (error) throw new Error(`Lettura delle menzioni non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    postId: row.post_id,
    commentId: row.comment_id ?? null,
    createdAt: row.created_at,
    authorFirstName: row.author_first_name ?? null,
    authorLastName: row.author_last_name ?? null,
    authorAvatarPath: row.author_avatar_path ?? null,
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
  | {
      ok: false;
      reason:
        | "not_allowed"
        | "not_found"
        | "invalid_topics"
        | "topic_unavailable"
        | "too_many_mentions"
        | "invalid_images";
    };

type DbError = { code: string; message: string; hint?: string | null };

function writeError(error: DbError, what: string): Extract<PostWriteResult, { ok: false }> {
  switch (error.code) {
    case "42501":
      return { ok: false, reason: "not_allowed" };
    case "P0002":
      if (error.hint === "topic") return { ok: false, reason: "topic_unavailable" };
      return { ok: false, reason: "not_found" };
    case "23514":
      return {
        ok: false,
        reason:
          error.hint === "mentions"
            ? "too_many_mentions"
            : error.hint === "images"
              ? "invalid_images"
              : "invalid_topics",
      };
    default:
      throw new Error(`${what} non riuscito: ${error.message}`);
  }
}

/** Testo semplice, documento dell'editor, temi, menzioni e foto di un post. */
export type PostWrite = {
  body: string;
  doc: Json;
  topicIds: string[];
  mentionIds: string[];
  imagePaths: string[];
};

export async function createPost(input: PostWrite): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_post", {
    p_body: input.body,
    p_topic_ids: input.topicIds,
    p_mention_ids: input.mentionIds,
    p_body_doc: input.doc,
    p_image_paths: input.imagePaths,
  });
  return error ? writeError(error, "Pubblicazione del post") : { ok: true };
}

export async function updatePost(postId: string, input: PostWrite): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_post", {
    p_post_id: postId,
    p_body: input.body,
    p_topic_ids: input.topicIds,
    p_mention_ids: input.mentionIds,
    p_body_doc: input.doc,
    p_image_paths: input.imagePaths,
  });
  return error ? writeError(error, "Modifica del post") : { ok: true };
}

/**
 * Link firmato per caricare una foto dal browser, senza passare dal server: Netlify accetta
 * richieste fino a 6 MB, le foto arrivano a 10. Lo storage controlla la policy adesso.
 */
export async function createPostImageUpload(
  path: string,
): Promise<{ ok: true; signedUrl: string } | { ok: false }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(IMAGES_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false };
  return { ok: true, signedUrl: data.signedUrl };
}

/** Link firmati per vedere le foto. Restituisce path → URL. */
export async function createPostImageUrls(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(IMAGES_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  if (error) throw new Error(`Link delle foto non riusciti: ${error.message}`);
  const urls = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

/** Toglie dallo storage foto proprie non più usate: la policy lascia solo le proprie. */
export async function removePostImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage.from(IMAGES_BUCKET).remove(paths);
  if (error) console.error(`Eliminazione delle foto non riuscita: ${error.message}`);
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

export type CommentWriteResult = { ok: true; id: string } | Extract<PostWriteResult, { ok: false }>;

export async function createComment(input: {
  postId: string;
  parentId: string | null;
  body: string;
  mentionIds: string[];
}): Promise<CommentWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_comment", {
    p_post_id: input.postId,
    p_parent_id: input.parentId as string,
    p_body: input.body,
    p_mention_ids: input.mentionIds,
  });
  return error ? writeError(error, "Pubblicazione del commento") : { ok: true, id: data };
}

export async function updateComment(
  commentId: string,
  body: string,
  mentionIds: string[],
): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_comment", {
    p_comment_id: commentId,
    p_body: body,
    p_mention_ids: mentionIds,
  });
  return error ? writeError(error, "Modifica del commento") : { ok: true };
}

export async function deleteComment(commentId: string): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_comment", { p_comment_id: commentId });
  return error ? writeError(error, "Eliminazione del commento") : { ok: true };
}

export async function setLiked(
  target: { postId: string } | { commentId: string },
  liked: boolean,
): Promise<PostWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_liked", {
    p_liked: liked,
    ...("postId" in target ? { p_post_id: target.postId } : { p_comment_id: target.commentId }),
  });
  return error ? writeError(error, "Mi piace") : { ok: true };
}
