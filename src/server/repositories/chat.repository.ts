import "server-only";

import type { ChatReadOnlyReason, ConversationType, GroupConversationType } from "@/lib/constants";
import { CHAT_READ_ONLY_REASONS } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Chat (C-01…C-05, S-05). Tutto passa dalla RLS: si legge solo dove si è membri, senza
 * eccezioni per lo staff. Conversazioni e membri si scrivono solo con le funzioni del database;
 * i messaggi con un insert, che la policy accetta solo dove si può scrivere.
 */

const BUCKET = "chat-attachments";
const SIGNED_URL_SECONDS = 60 * 60;

export type ConversationRow = {
  id: string;
  type: ConversationType;
  title: string | null;
  coachId: string | null;
  peer: {
    id: string;
    firstName: string;
    lastName: string;
    avatarPath: string | null;
    isStaff: boolean;
    /** Fin dove ha letto: per la spunta "Letto" (C-04). */
    lastReadAt: string | null;
  } | null;
  topicIds: string[];
  topicNames: string[];
  memberCount: number;
  readOnlyReason: ChatReadOnlyReason | null;
  muted: boolean;
  lastMessageAt: string | null;
  lastBody: string | null;
  lastHasAttachment: boolean;
  lastSenderId: string | null;
  lastSenderFirstName: string | null;
  unreadCount: number;
  createdAt: string;
};

function readOnlyReason(value: string | null | undefined): ChatReadOnlyReason | null {
  return CHAT_READ_ONLY_REASONS.find((reason) => reason === value) ?? null;
}

/** Le proprie conversazioni, dalla più recente; oppure una sola. */
export async function listConversations(conversationId?: string): Promise<ConversationRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    "my_conversations",
    conversationId ? { p_conversation_id: conversationId } : {},
  );
  if (error) throw new Error(`Lettura delle chat non riuscita: ${error.message}`);
  // Le colonne di un left join possono essere null: il tipo generato non lo sa.
  return (data ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title ?? null,
    coachId: row.coach_id ?? null,
    peer: row.peer_id
      ? {
          id: row.peer_id,
          firstName: row.peer_first_name ?? "",
          lastName: row.peer_last_name ?? "",
          avatarPath: row.peer_avatar_path ?? null,
          isStaff: row.peer_is_staff ?? false,
          lastReadAt: row.peer_last_read_at ?? null,
        }
      : null,
    topicIds: row.topic_ids ?? [],
    topicNames: row.topic_names ?? [],
    memberCount: row.member_count,
    readOnlyReason: readOnlyReason(row.read_only_reason),
    muted: row.muted ?? false,
    lastMessageAt: row.last_message_at ?? null,
    lastBody: row.last_body ?? null,
    lastHasAttachment: row.last_has_attachment ?? false,
    lastSenderId: row.last_sender_id ?? null,
    lastSenderFirstName: row.last_sender_first_name ?? null,
    unreadCount: row.unread_count,
    createdAt: row.created_at,
  }));
}

export async function countUnread(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("chat_unread_count");
  if (error) throw new Error(`Conteggio dei messaggi non riuscito: ${error.message}`);
  return data ?? 0;
}

export type MessageRow = {
  id: string;
  senderId: string | null;
  body: string;
  attachment: { path: string; name: string; type: string; size: number } | null;
  createdAt: string;
  senderFirstName: string | null;
  senderLastName: string | null;
  senderAvatarPath: string | null;
  senderIsStaff: boolean;
};

export type MessagesQuery = {
  conversationId: string;
  before?: { createdAt: string; id: string } | null;
  limit: number;
  messageId?: string;
};

/** Messaggi dal più recente: il blocco più nuovo, quelli prima del cursore, o uno solo. */
export async function listMessages(query: MessagesQuery): Promise<MessageRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("chat_messages", {
    p_conversation_id: query.conversationId,
    // La funzione accetta null: il tipo generato non lo sa.
    p_before_at: query.before?.createdAt as string,
    p_before_id: query.before?.id as string,
    p_limit: query.limit,
    p_message_id: query.messageId as string,
  });
  if (error) throw new Error(`Lettura dei messaggi non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    senderId: row.sender_id ?? null,
    body: row.body,
    attachment:
      row.attachment_path && row.attachment_name && row.attachment_type
        ? {
            path: row.attachment_path,
            name: row.attachment_name,
            type: row.attachment_type,
            size: row.attachment_size ?? 0,
          }
        : null,
    createdAt: row.created_at,
    senderFirstName: row.sender_first_name ?? null,
    senderLastName: row.sender_last_name ?? null,
    senderAvatarPath: row.sender_avatar_path ?? null,
    senderIsStaff: row.sender_is_staff,
  }));
}

export type ChatPersonRow = {
  id: string;
  firstName: string;
  lastName: string;
  avatarPath: string | null;
  isStaff: boolean;
};

export async function listMembers(conversationId: string): Promise<ChatPersonRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("chat_members", {
    p_conversation_id: conversationId,
  });
  if (error) throw new Error(`Lettura dei membri non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.user_id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarPath: row.avatar_path ?? null,
    isStaff: row.is_staff,
  }));
}

export type ChatCandidateRow = ChatPersonRow & { conversationId: string | null };

/** "Nuova chat" (C-01): coach e partecipanti attivi, con la chat che c'è già. */
export async function listCandidates(query: string, limit: number): Promise<ChatCandidateRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("chat_candidates", {
    p_query: query,
    p_limit: limit,
  });
  if (error) throw new Error(`Lettura delle persone non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarPath: row.avatar_path ?? null,
    isStaff: row.is_staff,
    conversationId: row.conversation_id ?? null,
  }));
}

export type ChatWriteResult<T = void> =
  { ok: true; data: T } | { ok: false; reason: "not_allowed" | "not_found" | "invalid_attachment" };

function failure(code: string | undefined, hint?: string | null) {
  if (code === "P0002") return { ok: false as const, reason: "not_found" as const };
  if (code === "23514" && hint === "attachment") {
    return { ok: false as const, reason: "invalid_attachment" as const };
  }
  if (code === "42501") return { ok: false as const, reason: "not_allowed" as const };
  return null;
}

/** Chat con una persona: la chat coach o la diretta, riusata se c'è già (S-05). */
export async function startDirectChat(userId: string): Promise<ChatWriteResult<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("start_direct_chat", { user_id: userId });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Apertura della chat non riuscita: ${error.message}`);
  }
  return { ok: true, data };
}

export async function createGroupChat(input: {
  type: GroupConversationType;
  title: string;
  memberIds: string[];
}): Promise<ChatWriteResult<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_group_chat", {
    p_type: input.type,
    p_title: input.title,
    p_member_ids: input.memberIds,
  });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Creazione della chat non riuscita: ${error.message}`);
  }
  return { ok: true, data };
}

export async function updateGroupChat(input: {
  conversationId: string;
  title: string;
  memberIds: string[];
}): Promise<ChatWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_group_chat", {
    p_conversation_id: input.conversationId,
    p_title: input.title,
    p_member_ids: input.memberIds,
  });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Modifica della chat non riuscita: ${error.message}`);
  }
  return { ok: true, data: undefined };
}

export async function markRead(conversationId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });
  if (error) throw new Error(`Chat non segnata come letta: ${error.message}`);
}

/** Invio (C-03): la policy controlla mittente e conversazione, il trigger l'allegato. */
export async function sendMessage(input: {
  conversationId: string;
  senderId: string;
  body: string;
  attachment: { path: string; name: string } | null;
}): Promise<ChatWriteResult<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      body: input.body,
      attachment_path: input.attachment?.path ?? null,
      attachment_name: input.attachment?.name ?? null,
    })
    .select("id")
    .single();
  if (error) {
    const result = failure(error.code, error.hint);
    if (result) return result;
    throw new Error(`Invio del messaggio non riuscito: ${error.message}`);
  }
  return { ok: true, data: data.id };
}

/**
 * Link firmato per caricare un allegato dal browser, senza passare dal server: Netlify accetta
 * richieste fino a 6 MB, gli allegati arrivano a 10. Lo storage controlla la policy adesso.
 */
export async function createAttachmentUpload(
  path: string,
): Promise<{ ok: true; signedUrl: string } | { ok: false }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false };
  return { ok: true, signedUrl: data.signedUrl };
}

/** Link firmati per aprire gli allegati. Restituisce path → URL. */
export async function createAttachmentUrls(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  if (error) throw new Error(`Link degli allegati non riusciti: ${error.message}`);
  const urls = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

/** Silenzia o riattiva una propria chat (C-06). */
export async function setMuted(conversationId: string, muted: boolean): Promise<ChatWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_conversation_muted", {
    p_conversation_id: conversationId,
    p_muted: muted,
  });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Silenziamento della chat non riuscito: ${error.message}`);
  }
  return { ok: true, data: undefined };
}

/** Segnala una propria chat allo staff (C-06). */
export async function reportConversation(
  conversationId: string,
  reason: string,
): Promise<ChatWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("report_conversation", {
    p_conversation_id: conversationId,
    p_reason: reason,
  });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Segnalazione della chat non riuscita: ${error.message}`);
  }
  return { ok: true, data: undefined };
}

export async function resolveReport(reportId: string): Promise<ChatWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("resolve_chat_report", { p_report_id: reportId });
  if (error) {
    const result = failure(error.code);
    if (result) return result;
    throw new Error(`Segnalazione non gestita: ${error.message}`);
  }
  return { ok: true, data: undefined };
}

export type ChatReportRow = {
  id: string;
  conversationId: string;
  conversationType: ConversationType;
  conversationTitle: string | null;
  reason: string;
  createdAt: string;
  resolvedAt: string | null;
  reporterName: string | null;
  members: { id: string; name: string }[];
};

function reportMembers(value: unknown): { id: string; name: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const { id, name } = item as Record<string, unknown>;
    return typeof id === "string" && typeof name === "string" ? [{ id, name }] : [];
  });
}

/** Segnalazioni per lo staff: le aperte prima. Mai i messaggi delle chat. */
export async function listReports(): Promise<ChatReportRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("chat_report_list");
  if (error) throw new Error(`Lettura delle segnalazioni non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    conversationType: row.conversation_type,
    conversationTitle: row.conversation_title ?? null,
    reason: row.reason,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at ?? null,
    reporterName:
      row.reporter_first_name === null || row.reporter_first_name === undefined
        ? null
        : `${row.reporter_first_name} ${row.reporter_last_name ?? ""}`.trim(),
    members: reportMembers(row.members),
  }));
}

export async function countOpenReports(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("chat_reports")
    .select("id", { count: "exact", head: true })
    .is("resolved_at", null);
  if (error) throw new Error(`Conteggio delle segnalazioni non riuscito: ${error.message}`);
  return count ?? 0;
}

export type MessageMatchRow = {
  conversationId: string;
  messageId: string;
  body: string;
  createdAt: string;
};

/** Ricerca nel testo dei messaggi delle proprie chat (C-05): l'ultimo che corrisponde. */
export async function searchMessages(query: string): Promise<MessageMatchRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("search_chat_messages", { p_query: query });
  if (error) throw new Error(`Ricerca nelle chat non riuscita: ${error.message}`);
  return (data ?? []).map((row) => ({
    conversationId: row.conversation_id,
    messageId: row.message_id,
    body: row.body,
    createdAt: row.created_at,
  }));
}

/** Home (H-01): l'ultimo messaggio di un coach di riferimento, o null. */
export async function latestCoachMessage(): Promise<{
  conversationId: string;
  messageId: string;
} | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("latest_coach_message");
  if (error) throw new Error(`Lettura dell'ultimo messaggio non riuscita: ${error.message}`);
  const [row] = data ?? [];
  return row ? { conversationId: row.conversation_id, messageId: row.message_id } : null;
}
