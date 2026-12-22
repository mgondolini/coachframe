import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import {
  VIDEO_NOTE_MAX_LENGTH,
  VIDEO_TITLE_MAX_LENGTH,
  VIDEO_STATUS_VALUES,
} from "@/lib/constants";
import { isEmptyDoc, plainTextLength, richDocSchema } from "@/lib/rich-text";
import { parseYouTubeId } from "@/lib/youtube";

/** Link YouTube incollato: watch?v=, youtu.be/ o shorts/, anche con &t= o ?si=. */
export const youtubeUrlField = z
  .string()
  .trim()
  .min(1, errorKey("validation.youtubeUrlRequired"))
  .refine((value) => parseYouTubeId(value) !== null, {
    message: errorKey("validation.youtubeUrlInvalid"),
  });

/**
 * Nota per i clienti (facoltativa): documento Tiptap con i soli formati ammessi, al massimo
 * 1.000 caratteri di testo. Un documento senza testo diventa null.
 */
export const videoNoteField = z
  .unknown()
  .nullable()
  .transform((value, ctx) => {
    if (value === null || value === undefined) return null;
    const parsed = richDocSchema.safeParse(value);
    if (!parsed.success) {
      ctx.addIssue({ code: "custom", message: errorKey("validation.videoNoteInvalid") });
      return z.NEVER;
    }
    if (plainTextLength(parsed.data) > VIDEO_NOTE_MAX_LENGTH) {
      ctx.addIssue({ code: "custom", message: errorKey("validation.videoNoteTooLong") });
      return z.NEVER;
    }
    return isEmptyDoc(parsed.data) ? null : parsed.data;
  });

/**
 * Modale "Aggiungi video" / "Modifica video" (A-10): lo stesso schema per il modulo e per
 * le Server Actions. youtubeId arriva dalla verifica del link.
 */
export const videoSchema = z.object({
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, errorKey("videos.errors.verifyFirst")),
  title: z
    .string()
    .trim()
    .min(1, errorKey("validation.videoTitleRequired"))
    .max(VIDEO_TITLE_MAX_LENGTH, errorKey("validation.videoTitleTooLong")),
  moduleId: z.uuid(errorKey("validation.moduleRequired")),
  note: videoNoteField,
  status: z.enum(VIDEO_STATUS_VALUES),
  /** "Avvisa i clienti" (A-10, punto 9): vale solo per un video pubblicato. */
  notifyClients: z.boolean().default(false),
  /** Video di benvenuto: uno solo, segnarne un altro toglie il segno a questo. */
  isWelcome: z.boolean().default(false),
});
export type VideoInput = z.input<typeof videoSchema>;
export type VideoOutput = z.output<typeof videoSchema>;

export const updateVideoSchema = videoSchema.extend({ videoId: z.uuid() });
export type UpdateVideoOutput = z.output<typeof updateVideoSchema>;

export const videoIdSchema = z.uuid();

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
