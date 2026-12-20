import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import { FEED_PAGE_SIZE, POST_MAX_LENGTH, POST_TOPICS_MAX } from "@/lib/constants";

const topicIdsField = z
  .array(z.uuid())
  .min(1, errorKey("validation.postTopicsRequired"))
  .max(POST_TOPICS_MAX, errorKey("validation.postTopicsTooMany"))
  .refine((ids) => new Set(ids).size === ids.length, errorKey("validation.postTopicsTooMany"));

/** Nuovo post e modifica (B-01): testo fino a 2.000 caratteri, da 1 a 3 temi. */
export const postSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, errorKey("validation.postBodyRequired"))
    .max(POST_MAX_LENGTH, errorKey("validation.postBodyTooLong")),
  topicIds: topicIdsField,
});
export type PostInput = z.input<typeof postSchema>;
export type PostOutput = z.output<typeof postSchema>;

export const updatePostSchema = postSchema.extend({ postId: z.uuid() });

export const postIdSchema = z.uuid();

/** Fissa o togli (B-06). */
export const postPinnedSchema = z.object({ postId: z.uuid(), pinned: z.boolean() });

/** Correzione dei temi da parte dello staff (B-06). */
export const postTopicsSchema = z.object({ postId: z.uuid(), topicIds: topicIdsField });

/** Pagina successiva della bacheca (B-03). */
export const feedPageSchema = z.object({
  topicId: z.uuid().nullable(),
  cursor: z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.uuid() }),
  limit: z.number().int().min(1).max(FEED_PAGE_SIZE).default(FEED_PAGE_SIZE),
});
