import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import {
  CHAT_ATTACHMENT_MAX_BYTES,
  CHAT_ATTACHMENT_TYPES,
  CHAT_PAGE_SIZE,
  CHAT_REPORT_REASON_MAX_LENGTH,
  CHAT_TITLE_MAX_LENGTH,
  GROUP_CONVERSATION_TYPES,
  MESSAGE_MAX_LENGTH,
} from "@/lib/constants";

export const conversationIdSchema = z.uuid();
export const userIdSchema = z.uuid();

/** Nome del file mostrato nel messaggio: senza cartelle, al massimo 200 caratteri. */
const attachmentNameField = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform((name) => name.replace(/[\\/]/g, "_"));

/** Allegato scelto (C-03): immagine o PDF fino a 10 MB. */
export const attachmentRequestSchema = z.object({
  conversationId: z.uuid(),
  name: attachmentNameField,
  type: z.enum(CHAT_ATTACHMENT_TYPES, errorKey("validation.attachmentType")),
  size: z
    .number()
    .int()
    .min(1, errorKey("validation.attachmentType"))
    .max(CHAT_ATTACHMENT_MAX_BYTES, errorKey("validation.attachmentTooLarge")),
});

/** Messaggio (C-03): testo fino a 2.000 caratteri, con un allegato già caricato o senza. */
export const messageSchema = z
  .object({
    conversationId: z.uuid(),
    body: z.string().trim().max(MESSAGE_MAX_LENGTH, errorKey("validation.messageTooLong")),
    attachment: z
      .object({ path: z.string().min(1).max(300), name: attachmentNameField })
      .nullable(),
  })
  .refine((value) => value.body.length > 0 || value.attachment !== null, {
    message: errorKey("validation.messageRequired"),
    path: ["body"],
  });
export type MessageInput = z.input<typeof messageSchema>;

/** Messaggi precedenti, a blocchi (NF-07). */
export const messagesPageSchema = z.object({
  conversationId: z.uuid(),
  cursor: z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.uuid() }),
  limit: z.number().int().min(1).max(CHAT_PAGE_SIZE).default(CHAT_PAGE_SIZE),
});

/** Un messaggio solo, arrivato in tempo reale. */
export const messageRefSchema = z.object({ conversationId: z.uuid(), messageId: z.uuid() });

export const chatSearchSchema = z.string().trim().max(100);

/** Gruppo o annunci (solo staff): titolo e membri. */
export const groupChatSchema = z.object({
  type: z.enum(GROUP_CONVERSATION_TYPES),
  title: z
    .string()
    .trim()
    .min(1, errorKey("validation.chatTitleRequired"))
    .max(CHAT_TITLE_MAX_LENGTH, errorKey("validation.chatTitleTooLong")),
  memberIds: z.array(z.uuid()).max(500).default([]),
});
export type GroupChatInput = z.input<typeof groupChatSchema>;
export type GroupChatOutput = z.output<typeof groupChatSchema>;

export const updateGroupChatSchema = groupChatSchema
  .omit({ type: true })
  .extend({ conversationId: z.uuid() });

/** "Chiedi come sbloccarlo": il coach a cui scrivere e il modulo, per il messaggio già scritto. */
export const askCoachSchema = z.object({
  coach: z.uuid().optional(),
  modulo: z.string().trim().max(120).optional(),
});

/** Silenzia o riattiva una chat (C-06). */
export const muteSchema = z.object({ conversationId: z.uuid(), muted: z.boolean() });

/** Segnalazione allo staff (C-06): motivo facoltativo. */
export const reportSchema = z.object({
  conversationId: z.uuid(),
  reason: z
    .string()
    .trim()
    .max(CHAT_REPORT_REASON_MAX_LENGTH, errorKey("validation.reportReasonTooLong"))
    .default(""),
});
export type ReportInput = z.input<typeof reportSchema>;
export type ReportOutput = z.output<typeof reportSchema>;

export const reportIdSchema = z.uuid();

/** Ricerca nel testo dei messaggi (C-05): almeno due caratteri. */
export const messageSearchSchema = z.string().trim().min(2).max(100);
