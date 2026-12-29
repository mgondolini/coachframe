/**
 * Testo formattato dei post (B-01): grassetto, corsivo, elenco puntato e link, come documento
 * Tiptap. Accanto resta sempre il testo semplice (postDocText): serve a menzioni, notifiche,
 * anteprime e al limite dei 2.000 caratteri. Le menzioni restano "@Nome Cognome" nel testo.
 */

import { z } from "zod";

import { RICH_TEXT_LINK } from "./rich-text";

export type PostMark =
  { type: "bold" } | { type: "italic" } | { type: "link"; attrs: { href: string } };
export type PostText = { type: "text"; text: string; marks?: PostMark[] };
export type PostInline = PostText | { type: "hardBreak" };
export type PostParagraph = { type: "paragraph"; content?: PostInline[] };
export type PostListItem = { type: "listItem"; content: PostParagraph[] };
export type PostBulletList = { type: "bulletList"; content: PostListItem[] };
export type PostBlock = PostParagraph | PostBulletList;
export type PostDoc = { type: "doc"; content: PostBlock[] };

const markSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({
    type: z.literal("link"),
    // target, rel e class di Tiptap non si salvano: li decide chi mostra il post.
    attrs: z
      .object({ href: z.string().trim().max(2000).regex(RICH_TEXT_LINK) })
      .transform(({ href }) => ({ href })),
  }),
]);

const inlineSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string().min(1).max(5000),
    marks: z.array(markSchema).max(3).optional(),
  }),
  z.object({ type: z.literal("hardBreak") }),
]);

const paragraphSchema = z.object({
  type: z.literal("paragraph"),
  content: z.array(inlineSchema).max(500).optional(),
});

const bulletListSchema = z.object({
  type: z.literal("bulletList"),
  content: z
    .array(
      z.object({
        type: z.literal("listItem"),
        content: z.array(paragraphSchema).min(1).max(20),
      }),
    )
    .min(1)
    .max(100),
});

/** Documento dell'editor con i soli formati ammessi: elenchi senza sotto-elenchi. */
export const postDocSchema: z.ZodType<PostDoc> = z.object({
  type: z.literal("doc"),
  content: z.array(z.union([paragraphSchema, bulletListSchema])).max(300),
});

function inlineText(content: PostInline[] | undefined): string {
  return (content ?? []).map((node) => (node.type === "text" ? node.text : "\n")).join("");
}

/**
 * Testo semplice del post: un paragrafo per riga, le voci dell'elenco con "• ". È quello che
 * leggono notifiche e anteprime, e che conta il contatore.
 */
export function postDocText(doc: PostDoc): string {
  const lines = doc.content.flatMap((block) =>
    block.type === "paragraph"
      ? [inlineText(block.content)]
      : block.content.map(
          (item) =>
            `• ${item.content.map((paragraph) => inlineText(paragraph.content)).join("\n")}`,
        ),
  );
  return lines.join("\n").trim();
}

/** Un post scritto prima dell'editor: ogni riga diventa un paragrafo. */
export function textToPostDoc(body: string): PostDoc {
  return {
    type: "doc",
    content: body
      .split("\n")
      .map((line) =>
        line
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
  };
}

/** Il documento salvato, controllato di nuovo: uno non valido non si mostra. */
export function storedPostDoc(value: unknown): PostDoc | null {
  if (value === null || value === undefined) return null;
  const parsed = postDocSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
