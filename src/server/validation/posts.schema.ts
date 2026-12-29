import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import {
  COMMENT_MAX_LENGTH,
  FEED_PAGE_SIZE,
  MENTIONS_MAX,
  POST_IMAGE_MAX_BYTES,
  POST_IMAGE_TYPES,
  POST_IMAGES_MAX,
  POST_MAX_LENGTH,
  POST_TOPICS_MAX,
} from "@/lib/constants";
import { postDocSchema, postDocText } from "@/lib/post-doc";

const topicIdsField = z
  .array(z.uuid())
  .min(1, errorKey("validation.postTopicsRequired"))
  .max(POST_TOPICS_MAX, errorKey("validation.postTopicsTooMany"))
  .refine((ids) => new Set(ids).size === ids.length, errorKey("validation.postTopicsTooMany"));

/** Persone menzionate (B-05): al massimo 10 per testo. */
const mentionIdsField = z
  .array(z.uuid())
  .max(MENTIONS_MAX, errorKey("validation.mentionsTooMany"))
  .default([]);

/** Foto già caricate nella propria cartella: <autore>/<file>.<estensione>. */
export const postImagePathField = z
  .string()
  .regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/, errorKey("board.errors.imageInvalid"));

/**
 * Nuovo post e modifica (B-01): testo formattato fino a 2.000 caratteri, da 1 a 3 temi e fino
 * a 4 foto. Il testo semplice (body) si ricava dal documento.
 */
export const postSchema = z
  .object({
    doc: z.unknown().pipe(postDocSchema),
    topicIds: topicIdsField,
    mentionIds: mentionIdsField,
    imagePaths: z
      .array(postImagePathField)
      .max(POST_IMAGES_MAX, errorKey("validation.postImagesTooMany"))
      .refine(
        (paths) => new Set(paths).size === paths.length,
        errorKey("board.errors.imageInvalid"),
      )
      .default([]),
  })
  .transform((value) => ({ ...value, body: postDocText(value.doc) }))
  .superRefine((value, ctx) => {
    if (!value.body) {
      ctx.addIssue({
        code: "custom",
        path: ["doc"],
        message: errorKey("validation.postBodyRequired"),
      });
    } else if (value.body.length > POST_MAX_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: ["doc"],
        message: errorKey("validation.postBodyTooLong"),
      });
    }
  });
export type PostInput = z.input<typeof postSchema>;
export type PostOutput = z.output<typeof postSchema>;

export const updatePostSchema = z.object({ postId: z.uuid() }).and(postSchema);

/** Link per caricare una foto (B-01): tipo e peso li controlla anche lo storage. */
export const postImageUploadSchema = z.object({
  type: z.enum(POST_IMAGE_TYPES, errorKey("board.errors.imageType")),
  size: z.number().int().min(1).max(POST_IMAGE_MAX_BYTES, errorKey("board.errors.imageTooLarge")),
});

/** Foto caricate e poi tolte prima di pubblicare. */
export const discardPostImagesSchema = z.array(postImagePathField).min(1).max(POST_IMAGES_MAX);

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

const commentBodyField = z
  .string()
  .trim()
  .min(1, errorKey("validation.commentBodyRequired"))
  .max(COMMENT_MAX_LENGTH, errorKey("validation.commentBodyTooLong"));

/** Nuovo commento o risposta (B-04). */
export const commentSchema = z.object({
  postId: z.uuid(),
  parentId: z.uuid().nullable().default(null),
  body: commentBodyField,
  mentionIds: mentionIdsField,
});

/** Modifica del proprio commento (B-06). */
export const updateCommentSchema = z.object({
  commentId: z.uuid(),
  body: commentBodyField,
  mentionIds: mentionIdsField,
});

export const commentIdSchema = z.uuid();

/** "Mi piace" e toglierlo (B-04), su un post o su un commento. */
export const likeSchema = z.object({
  target: z.enum(["post", "comment"]),
  id: z.uuid(),
  liked: z.boolean(),
});

/** Ricerca nell'elenco che si apre scrivendo @ (B-05). */
export const mentionSearchSchema = z.string().trim().max(40);
