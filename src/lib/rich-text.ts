/**
 * Nota dei video in formato ricco (A-10, V-04): documento JSON di Tiptap con solo questi
 * formati: paragrafi, titoli (livelli 2 e 3), elenchi puntati e numerati, a capo,
 * grassetto, corsivo, barrato e link http, https o mailto. Lo stesso schema controlla il
 * modulo, la Server Action e la nota letta dal database prima di mostrarla ai clienti:
 * nodi, formati o attributi diversi vengono rifiutati o tolti.
 */

import { z } from "zod";

/** Link ammessi nella nota: mai javascript: o data:. */
export const RICH_TEXT_LINK = /^(https?:\/\/[^\s]+|mailto:[^\s]+)$/i;

/** Annidamento massimo (elenchi dentro elenchi): protegge il server da JSON patologici. */
const MAX_DEPTH = 12;

export type RichMark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "strike" }
  | { type: "link"; attrs: { href: string } };
export type RichText = { type: "text"; text: string; marks?: RichMark[] };
export type RichHardBreak = { type: "hardBreak" };
export type RichInline = RichText | RichHardBreak;
export type RichParagraph = { type: "paragraph"; content?: RichInline[] };
export type RichHeading = { type: "heading"; attrs: { level: 2 | 3 }; content?: RichInline[] };
export type RichListItem = { type: "listItem"; content: RichListChild[] };
export type RichBulletList = { type: "bulletList"; content: RichListItem[] };
export type RichOrderedList = {
  type: "orderedList";
  attrs?: { start?: number };
  content: RichListItem[];
};
export type RichListChild = RichParagraph | RichBulletList | RichOrderedList;
export type RichBlock = RichParagraph | RichHeading | RichBulletList | RichOrderedList;
export type RichDoc = { type: "doc"; content: RichBlock[] };

const markSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({ type: z.literal("strike") }),
  z.object({
    type: z.literal("link"),
    // target, rel e class di Tiptap non si salvano: li decide il renderer.
    attrs: z.object({ href: z.string().trim().max(2000).regex(RICH_TEXT_LINK) }),
  }),
]);

const inlineSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string().min(1).max(5000),
    marks: z.array(markSchema).max(4).optional(),
  }),
  z.object({ type: z.literal("hardBreak") }),
]);

const paragraphSchema = z.object({
  type: z.literal("paragraph"),
  content: z.array(inlineSchema).max(500).optional(),
});

const headingSchema = z.object({
  type: z.literal("heading"),
  attrs: z.object({ level: z.union([z.literal(2), z.literal(3)]) }),
  content: z.array(inlineSchema).max(500).optional(),
});

const listItemSchema: z.ZodType<RichListItem> = z.lazy(() =>
  z.object({
    type: z.literal("listItem"),
    content: z.array(listChildSchema).min(1).max(50),
  }),
);

const bulletListSchema: z.ZodType<RichBulletList> = z.lazy(() =>
  z.object({ type: z.literal("bulletList"), content: z.array(listItemSchema).min(1).max(200) }),
);

const orderedListSchema: z.ZodType<RichOrderedList> = z.lazy(() =>
  z.object({
    type: z.literal("orderedList"),
    attrs: z.object({ start: z.number().int().min(0).max(10_000).optional() }).optional(),
    content: z.array(listItemSchema).min(1).max(200),
  }),
);

const listChildSchema: z.ZodType<RichListChild> = z.lazy(() =>
  z.union([paragraphSchema, bulletListSchema, orderedListSchema]),
);

const blockSchema: z.ZodType<RichBlock> = z.lazy(() =>
  z.union([paragraphSchema, headingSchema, bulletListSchema, orderedListSchema]),
);

function depth(value: unknown, level = 0): number {
  if (level > MAX_DEPTH) return level;
  if (!value || typeof value !== "object") return level;
  const content = (value as { content?: unknown }).content;
  if (!Array.isArray(content)) return level;
  return Math.max(level, ...content.map((child) => depth(child, level + 1)));
}

/** Documento Tiptap valido, con i soli formati ammessi. */
export const richDocSchema: z.ZodType<RichDoc> = z
  .unknown()
  .refine((value) => depth(value) <= MAX_DEPTH)
  .pipe(z.object({ type: z.literal("doc"), content: z.array(blockSchema).max(500) }));

/** Testo senza formattazione: quello che conta il contatore (0/1.000). */
export function plainText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const { type, text, content } = node as { type?: unknown; text?: unknown; content?: unknown };
  if (type === "text" && typeof text === "string") return text;
  if (!Array.isArray(content)) return "";
  return content.map(plainText).join("");
}

export function plainTextLength(node: unknown): number {
  return plainText(node).length;
}

/** Documento senza testo (solo paragrafi vuoti): equivale a nessuna nota. */
export function isEmptyDoc(doc: RichDoc): boolean {
  return plainText(doc).trim() === "";
}

/** Link scritto senza protocollo: "esempio.it" diventa "https://esempio.it". */
export function normalizeLinkHref(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const href = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return RICH_TEXT_LINK.test(href) ? href : null;
}
