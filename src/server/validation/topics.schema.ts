import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import { TOPIC_COLORS, TOPIC_NAME_MAX_LENGTH } from "@/lib/constants";

/** Nuovo tema e modifica (A-12): nome fino a 30 caratteri e un colore della palette. */
export const topicSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, errorKey("validation.topicNameRequired"))
    .max(TOPIC_NAME_MAX_LENGTH, errorKey("validation.topicNameTooLong")),
  color: z.enum(TOPIC_COLORS),
});
export type TopicInput = z.input<typeof topicSchema>;
export type TopicOutput = z.output<typeof topicSchema>;

export const updateTopicSchema = topicSchema.extend({ topicId: z.uuid() });

/** Archivia o ripristina (A-12). */
export const topicArchivedSchema = z.object({ topicId: z.uuid(), archived: z.boolean() });

/** Nuovo ordine di tutti i temi (A-11). */
export const reorderTopicsSchema = z.array(z.uuid()).min(1).max(100);
