"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as videosService from "@/server/services/videos.service";
import {
  addVideoSchema,
  reorderVideosSchema,
  videoProgressSchema,
  youtubeUrlField,
} from "@/server/validation/videos.schema";

/** "Verifica" (A-10): titolo e anteprima dal link YouTube. */
export async function verifyYouTubeAction(
  url: unknown,
): Promise<ActionResult<{ youtubeId: string; title: string; thumbnailUrl: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = youtubeUrlField.safeParse(url);
  if (!parsed.success) return fail("validation.youtubeUrlInvalid");
  const result = await videosService.verifyYouTubeLink(parsed.data);
  if (!result.ok) {
    if (result.reason === "invalid") return fail("validation.youtubeUrlInvalid");
    if (result.reason === "not_found") return fail("videos.errors.youtubeNotFound");
    return fail("videos.errors.youtubeUnavailable");
  }
  return ok({
    youtubeId: result.youtubeId,
    title: result.title,
    thumbnailUrl: result.thumbnailUrl,
  });
}

/** "Salva video" (A-10): pubblicato subito o bozza. */
export async function createVideoAction(
  input: unknown,
): Promise<ActionResult<{ id: string; moduleId: string; title: string }>> {
  await requireUser(STAFF_ROLES);
  const parsed = addVideoSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await videosService.createVideo(parsed.data);
  if (!result.ok) {
    if (result.reason === "module_not_found") return fail("videos.errors.moduleNotFound");
    return fail("videos.errors.notAllowed");
  }
  revalidatePath("/admin/video");
  return ok({ id: result.id, moduleId: parsed.data.moduleId, title: parsed.data.title });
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
