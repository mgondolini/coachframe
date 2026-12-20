"use server";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES, STAFF_ROLES } from "@/lib/constants";
import type { ChatWriteResult } from "@/server/repositories/chat.repository";
import { requireUser } from "@/server/services/auth.service";
import * as chatService from "@/server/services/chat.service";
import {
  attachmentRequestSchema,
  chatSearchSchema,
  conversationIdSchema,
  groupChatSchema,
  messageRefSchema,
  messageSchema,
  messagesPageSchema,
  updateGroupChatSchema,
  userIdSchema,
} from "@/server/validation/chat.schema";

function chatFailure(reason: Extract<ChatWriteResult, { ok: false }>["reason"]) {
  switch (reason) {
    case "not_found":
      return fail("chat.errors.notFound");
    case "invalid_attachment":
      return fail("chat.errors.attachmentFailed");
    default:
      return fail("chat.errors.notAllowed");
  }
}

/** Elenco delle chat, ricaricato quando arriva un messaggio. */
export async function loadChatListAction(): Promise<ActionResult<chatService.ChatList>> {
  const user = await requireUser(ROLES);
  return ok(await chatService.getChatList(user));
}

/** Messaggi da leggere, per il badge del menu (C-05). */
export async function loadUnreadCountAction(): Promise<ActionResult<number>> {
  await requireUser(ROLES);
  return ok(await chatService.getUnreadCount());
}

/** Messaggi precedenti (NF-07). */
export async function loadOlderMessagesAction(
  input: unknown,
): Promise<ActionResult<chatService.MessagePage>> {
  const user = await requireUser(ROLES);
  const parsed = messagesPageSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await chatService.loadOlderMessages(user, parsed.data));
}

/** Un messaggio arrivato in tempo reale: la RLS dice se si legge. */
export async function loadMessageAction(
  input: unknown,
): Promise<ActionResult<chatService.ChatMessage | null>> {
  const user = await requireUser(ROLES);
  const parsed = messageRefSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await chatService.loadMessage(user, parsed.data.conversationId, parsed.data.messageId));
}

export async function markConversationReadAction(conversationId: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = conversationIdSchema.safeParse(conversationId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  await chatService.markConversationRead(parsed.data);
  return ok();
}

/** Link per caricare un allegato (C-03): tipo e dimensione si controllano qui e nello storage. */
export async function prepareAttachmentAction(
  input: unknown,
): Promise<ActionResult<chatService.AttachmentUpload>> {
  const user = await requireUser(ROLES);
  const parsed = attachmentRequestSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues.find(
      (item) => item.path[0] === "size" || item.path[0] === "type",
    );
    return fail(
      issue?.path[0] === "size" ? "validation.attachmentTooLarge" : "validation.attachmentType",
    );
  }
  const upload = await chatService.prepareAttachment(user, parsed.data);
  return upload ? ok(upload) : fail("chat.errors.notAllowed");
}

/** Invio (C-03): la policy accetta solo membri che possono scrivere, a proprio nome. */
export async function sendMessageAction(
  input: unknown,
): Promise<ActionResult<chatService.ChatMessage>> {
  const user = await requireUser(ROLES);
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await chatService.sendMessage(user, parsed.data);
  if (!result.ok) return chatFailure(result.reason);
  return ok(result.data);
}

/** "Nuova chat" e membri dei gruppi: ricerca per nome (C-01). */
export async function searchChatPeopleAction(
  query: unknown,
): Promise<ActionResult<chatService.ChatCandidate[]>> {
  await requireUser(ROLES);
  const parsed = chatSearchSchema.safeParse(query);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  return ok(await chatService.searchPeople(parsed.data));
}

/** Apre la chat con una persona, o riapre quella che c'è già (S-05). */
export async function startDirectChatAction(userId: unknown): Promise<ActionResult<string>> {
  const user = await requireUser(ROLES);
  const parsed = userIdSchema.safeParse(userId);
  if (!parsed.success) return fail("common.errors.invalidRequest");
  const result = await chatService.startDirectChat(parsed.data);
  if (!result.ok) return chatFailure(result.reason);
  return ok(chatService.chatHref(user, result.data));
}

/** Nuovo gruppo o nuovo canale di annunci: solo lo staff. */
export async function createGroupChatAction(input: unknown): Promise<ActionResult<string>> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = groupChatSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await chatService.createGroupChat(parsed.data);
  if (!result.ok) return chatFailure(result.reason);
  return ok(chatService.chatHref(user, result.data));
}

export async function updateGroupChatAction(input: unknown): Promise<ActionResult> {
  await requireUser(STAFF_ROLES);
  const parsed = updateGroupChatSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");
  const result = await chatService.updateGroupChat(parsed.data);
  if (!result.ok) return chatFailure(result.reason);
  return ok();
}
