"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as notificationsService from "@/server/services/notifications.service";
import * as videosService from "@/server/services/videos.service";
import {
  reorderVideosSchema,
  updateVideoSchema,
  videoIdSchema,
  videoProgressSchema,
  videoSchema,
  youtubeUrlField,
} from "@/server/validation/videos.schema";
import { moduleIdSchema } from "@/server/validation/modules.schema";

type VerifyFailure = Exclude<
  Awaited<ReturnType<typeof videosService.verifyYouTubeLink>>,
  { ok: true }
>;
type SaveFailure = Exclude<Awaited<ReturnType<typeof videosService.createVideo>>, { ok: true }>;

function youtubeFailure(reason: VerifyFailure["reason"]) {
  switch (reason) {
    case "invalid":
      return fail("validation.youtubeUrlInvalid");
    case "not_found":
      return fail("videos.errors.youtubeNotFound");
    case "not_embeddable":
      return fail("videos.errors.youtubeNotEmbeddable");
    default:
      return fail("videos.errors.youtubeUnavailable");
  }
}

function saveFailure(reason: SaveFailure["reason"]) {
  switch (reason) {
    case "module_not_found":
      return fail("videos.errors.moduleNotFound");
    case "not_found":
      return fail("videos.errors.youtubeNotFound");
    case "not_embeddable":
    case "unavailable":
      return youtubeFailure(reason);
    default:
      return fail("videos.errors.notAllowed");
  }
}

/** Verifica del link mentre si incolla (A-10): titolo, canale e anteprima da oEmbed. */
export async function verifyYoutubeLinkAction(
  url: unknown,
): Promise<ActionResult<videosService.YouTubeVideo>> {
  await requireUser(STAFF_ROLES);
  const parsed = youtubeUrlField.safeParse(url);
  if (!parsed.success) return fail("validation.youtubeUrlInvalid");
  const result = await videosService.verifyYouTubeLink(parsed.data);
  if (!result.ok) return youtubeFailure(result.reason);
  return ok({
    youtubeId: result.youtubeId,
    title: result.title,
    channel: result.channel,
    thumbnailUrl: result.thumbnailUrl,
  });
}

/** "Pubblica" o "Salva come bozza" dalla modale (A-10). */
export async function createVideoAction(
  input: unknown,
): Promise<ActionResult<{ id: string; title: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = videoSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await videosService.createVideo(parsed.data);
  if (!result.ok) return saveFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidatePath("/admin/video");
  return ok({ id: result.id, title: parsed.data.title });
}

/** "Salva modifiche" (o "Pubblica" per una bozza) dalla stessa modale. */
export async function updateVideoAction(input: unknown): Promise<ActionResult<{ title: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = updateVideoSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await videosService.updateVideo(parsed.data);
  if (!result.ok) return saveFailure(result.reason);
  notificationsService.schedulePushDelivery();
  revalidatePath("/admin/video");
  revalidatePath("/app", "layout");
  return ok({ title: parsed.data.title });
}

/** "Avvisa i clienti": quanti clienti vedono il modulo scelto nella modale. */
export async function moduleAudienceCountAction(moduleId: unknown): Promise<ActionResult<number>> {
  await requireUser(STAFF_ROLES);
  const parsed = moduleIdSchema.safeParse(moduleId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await videosService.moduleAudienceCount(parsed.data));
}

/** "Elimina video", dopo la conferma. */
export async function deleteVideoAction(videoId: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = videoIdSchema.safeParse(videoId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await videosService.deleteVideo(parsed.data);
  if (!result.ok) return fail("videos.errors.videoNotFound");
  revalidatePath("/admin/video");
  revalidatePath("/app", "layout");
  return ok();
}

/** Trascinamento nella tabella (A-08): nuovo ordine dei video del modulo. */
export async function reorderVideosAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = reorderVideosSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await videosService.reorderVideos(parsed.data.moduleId, parsed.data.ids);
  if (!result.ok) {
    return fail(
      result.reason === "stale" ? "videos.errors.reorderStale" : "videos.errors.notAllowed",
    );
  }
  revalidatePath("/admin/video");
  return ok();
}

/** Il player salva apertura, ultima posizione e completamento (V-06). Solo il cliente. */
export async function saveVideoProgressAction(input: unknown): Promise<ActionResult> {
  await requireUser(["client"]);
  const parsed = videoProgressSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const saved = await videosService.saveVideoProgress(parsed.data);
  if (!saved) return fail("videos.errors.videoNotFound");
  return ok();
}
