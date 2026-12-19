import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import {
  VIDEO_NOTE_MAX_LENGTH,
  VIDEO_TITLE_MAX_LENGTH,
  VIDEO_STATUS_VALUES,
} from "@/lib/constants";
import { parseYouTubeId } from "@/lib/youtube";

/** Link YouTube incollato: ne resta l'id di 11 caratteri. */
export const youtubeUrlField = z
  .string()
  .trim()
  .min(1, errorKey("validation.youtubeUrlRequired"))
  .refine((value) => parseYouTubeId(value) !== null, {
    message: errorKey("validation.youtubeUrlInvalid"),
  });

/** "Aggiungi video" (A-10). youtubeId arriva da "Verifica". */
export const addVideoSchema = z.object({
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, errorKey("videos.errors.verifyFirst")),
  title: z
    .string()
    .trim()
    .min(1, errorKey("validation.videoTitleRequired"))
    .max(VIDEO_TITLE_MAX_LENGTH, errorKey("validation.videoTitleTooLong")),
  moduleId: z.uuid(errorKey("validation.moduleRequired")),
  note: z.string().trim().max(VIDEO_NOTE_MAX_LENGTH, errorKey("validation.videoNoteTooLong")),
  status: z.enum(VIDEO_STATUS_VALUES),
});
export type AddVideoInput = z.input<typeof addVideoSchema>;
export type AddVideoOutput = z.output<typeof addVideoSchema>;

/** Nuovo ordine dei video di un modulo (A-08). */
export const reorderVideosSchema = z.object({
  moduleId: z.uuid(),
  ids: z.array(z.uuid()).min(1).max(500),
});

/** Avanzamento dal player (V-06): posizione e durata in secondi, null per la sola apertura. */
export const videoProgressSchema = z.object({
  videoId: z.uuid(),
  positionSeconds: z.number().int().min(0).max(86_400).nullable(),
  durationSeconds: z.number().int().min(0).max(86_400).nullable(),
});
