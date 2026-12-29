"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES, STAFF_ROLES } from "@/lib/constants";
import type { PostWriteResult } from "@/server/repositories/posts.repository";
import { requireUser } from "@/server/services/auth.service";
import * as postsService from "@/server/services/posts.service";
import * as notificationsService from "@/server/services/notifications.service";
import {
  commentIdSchema,
  commentSchema,
  discardPostImagesSchema,
  feedPageSchema,
  likeSchema,
  mentionSearchSchema,
  postIdSchema,
  postImageUploadSchema,
  postPinnedSchema,
  postSchema,
  postTopicsSchema,
  updateCommentSchema,
  updatePostSchema,
} from "@/server/validation/posts.schema";

function postFailure(reason: Extract<PostWriteResult, { ok: false }>["reason"]) {
  switch (reason) {
    case "not_found":
      return fail("board.errors.notFound");
    case "invalid_topics":
      return fail("validation.postTopicsRequired");
    case "topic_unavailable":
      return fail("board.errors.topicUnavailable");
    case "too_many_mentions":
      return fail("validation.mentionsTooMany");
    case "invalid_images":
      return fail("board.errors.imageInvalid");
    default:
      return fail("board.errors.notAllowed");
  }
}

function revalidateBoard() {
  revalidatePath("/app/bacheca");
  revalidatePath("/admin/bacheca");
  revalidatePath("/admin/temi");
}

/** Pagina successiva della bacheca (B-03): la RLS decide cosa si legge. */
export async function loadFeedPageAction(
  input: unknown,
): Promise<ActionResult<postsService.FeedPage>> {
  const user = await requireUser(ROLES);
  const parsed = feedPageSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await postsService.loadFeedPage(user, parsed.data));
}

/** "Pubblica" (B-01): staff e clienti In percorso, controllato dal database (S-04). */
export async function createPostAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await postsService.createPost(parsed.data);
  if (!result.ok) return postFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidateBoard();
  return ok();
}

/** Modifica del proprio post: testo, foto e temi (B-06). Restituisce il post aggiornato. */
export async function updatePostAction(
  input: unknown,
): Promise<ActionResult<postsService.FeedPost | null>> {
  const user = await requireUser(ROLES);
  const parsed = updatePostSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await postsService.updatePost(parsed.data.postId, parsed.data);
  if (!result.ok) return postFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidateBoard();
  return ok(await postsService.loadPost(user, parsed.data.postId));
}

/** Link per caricare una foto del post dal browser (B-01): chi può scrivere, nella sua cartella. */
export async function createPostImageUploadAction(
  input: unknown,
): Promise<ActionResult<{ path: string; signedUrl: string }>> {
  const user = await requireUser(ROLES);
  const parsed = postImageUploadSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return fail(field === "size" ? "board.errors.imageTooLarge" : "board.errors.imageType");
  }
  const upload = await postsService.createPostImageUpload(user, parsed.data.type);
  if (!upload.ok) return fail("board.errors.notAllowed");
  return ok({ path: upload.path, signedUrl: upload.signedUrl });
}

/** Foto caricate e poi tolte prima di pubblicare. */
export async function discardPostImagesAction(paths: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = discardPostImagesSchema.safeParse(paths);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  await postsService.discardPostImages(user, parsed.data);
  return ok();
}

/** Elimina il proprio post, o lo nasconde lo staff (B-06, B-07). */
export async function deletePostAction(postId: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = postIdSchema.safeParse(postId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await postsService.deletePost(parsed.data);
  if (!result.ok) return postFailure(result.reason);
  revalidateBoard();
  return ok();
}

/** Fissa o togli (B-06): solo lo staff. */
export async function setPostPinnedAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = postPinnedSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await postsService.setPostPinned(parsed.data.postId, parsed.data.pinned);
  if (!result.ok) return postFailure(result.reason);
  revalidateBoard();
  return ok();
}

/** Correzione dei temi (B-06): solo lo staff. */
export async function setPostTopicsAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = postTopicsSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await postsService.setPostTopics(parsed.data.postId, parsed.data.topicIds);
  if (!result.ok) return postFailure(result.reason);
  revalidateBoard();
  return ok();
}

/** Un post arrivato in tempo reale (B-04): la RLS decide se si legge. */
export async function loadPostAction(
  postId: unknown,
): Promise<ActionResult<postsService.FeedPost | null>> {
  const user = await requireUser(ROLES);
  const parsed = postIdSchema.safeParse(postId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await postsService.loadPost(user, parsed.data));
}

/** Tutti i commenti di un post ("Mostra tutti i commenti"). */
export async function loadCommentsAction(
  postId: unknown,
): Promise<ActionResult<{ comments: postsService.FeedComment[]; asOf: string }>> {
  const user = await requireUser(ROLES);
  const parsed = postIdSchema.safeParse(postId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await postsService.loadComments(user, parsed.data));
}

/** Un commento arrivato in tempo reale (B-04). */
export async function loadCommentAction(
  commentId: unknown,
): Promise<ActionResult<postsService.FeedComment | null>> {
  const user = await requireUser(ROLES);
  const parsed = commentIdSchema.safeParse(commentId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await postsService.loadComment(user, parsed.data));
}

/**
 * Nuovo commento o risposta (B-04): restituisce il commento, per mostrarlo subito. Le azioni
 * sui commenti non ricaricano la pagina: l'elenco si aggiorna nel browser e in tempo reale.
 */
export async function createCommentAction(
  input: unknown,
): Promise<ActionResult<postsService.FeedComment>> {
  const user = await requireUser(ROLES);
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await postsService.createComment(parsed.data);
  if (!result.ok) return postFailure(result.reason);
  notificationsService.schedulePushDelivery();
  const comment = await postsService.loadComment(user, result.id);
  if (!comment) return fail("board.errors.notFound");
  return ok(comment);
}

/** Modifica del proprio commento (B-06). */
export async function updateCommentAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = updateCommentSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const { commentId, body, mentionIds } = parsed.data;
  const result = await postsService.updateComment(commentId, body, mentionIds);
  if (!result.ok) return postFailure(result.reason);
  notificationsService.schedulePushDelivery();
  return ok();
}

/** Elimina il proprio commento, o lo nasconde lo staff (B-06, B-07). */
export async function deleteCommentAction(commentId: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = commentIdSchema.safeParse(commentId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await postsService.deleteComment(parsed.data);
  if (!result.ok) return postFailure(result.reason);
  return ok();
}

/** "Mi piace" e toglierlo (B-04), su un post o su un commento. */
export async function setLikedAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = likeSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const { target, id, liked } = parsed.data;
  const result = await postsService.setLiked(
    target === "post" ? { postId: id } : { commentId: id },
    liked,
  );
  if (!result.ok) return postFailure(result.reason);
  return ok();
}

/** Elenco che si apre scrivendo @ (B-05). */
export async function searchMentionsAction(
  query: unknown,
): Promise<ActionResult<postsService.MentionCandidate[]>> {
  await requireUser(ROLES);
  const parsed = mentionSearchSchema.safeParse(query);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await postsService.searchMentions(parsed.data));
}
