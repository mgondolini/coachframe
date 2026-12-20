"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES, STAFF_ROLES } from "@/lib/constants";
import type { PostWriteResult } from "@/server/repositories/posts.repository";
import { requireUser } from "@/server/services/auth.service";
import * as postsService from "@/server/services/posts.service";
import {
  feedPageSchema,
  postIdSchema,
  postPinnedSchema,
  postSchema,
  postTopicsSchema,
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
  const result = await postsService.createPost(parsed.data.body, parsed.data.topicIds);
  if (!result.ok) return postFailure(result.reason);
  revalidateBoard();
  return ok();
}

/** Modifica del proprio post: testo e temi (B-06). */
export async function updatePostAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = updatePostSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const { postId, body, topicIds } = parsed.data;
  const result = await postsService.updatePost(postId, body, topicIds);
  if (!result.ok) return postFailure(result.reason);
  revalidateBoard();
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
