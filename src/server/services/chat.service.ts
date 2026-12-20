import "server-only";

import { attachmentPath, excerptAround, isImageType } from "@/lib/chat";
import type { CoachChatRef } from "@/lib/coach-contact";
import {
  CHAT_PAGE_SIZE,
  ROLE_AREA,
  type ChatAttachmentType,
  type ChatReadOnlyReason,
  type ConversationType,
  type GroupConversationType,
} from "@/lib/constants";
import * as avatarsRepository from "@/server/repositories/avatars.repository";
import * as chatRepository from "@/server/repositories/chat.repository";
import * as postsRepository from "@/server/repositories/posts.repository";
import type { CurrentUser } from "@/server/services/auth.service";

/**
 * Chat (C-01…C-05, S-05, ST-03). Chi legge cosa e dove si scrive lo decide il database; qui si
 * aggiungono nomi, foto, link firmati degli allegati e i blocchi di messaggi.
 */

function fullName(first: string | null, last: string | null): string {
  return `${first ?? ""} ${last ?? ""}`.trim();
}

export type ChatPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  isStaff: boolean;
};

export type ChatSummary = {
  id: string;
  type: ConversationType;
  /** Titolo del gruppo, o nome dell'altra persona; null se il suo account non c'è più. */
  name: string | null;
  avatarUrl: string | null;
  /** L'altra persona fa parte dello staff (chat dirette). */
  peerIsStaff: boolean;
  /** L'altra persona (chat coach e dirette): per l'indicatore online. */
  peerId: string | null;
  /** Fin dove l'altra persona ha letto, per la spunta "Letto" (C-04). */
  peerLastReadAt: string | null;
  /** Chat silenziata da chi guarda (C-06). */
  muted: boolean;
  coachId: string | null;
  /** Temi del coach di riferimento (chat coach), es. "Marketing". */
  topics: string[];
  topicIds: string[];
  memberCount: number;
  readOnlyReason: ChatReadOnlyReason | null;
  lastMessage: {
    preview: string;
    hasAttachment: boolean;
    mine: boolean;
    senderFirstName: string | null;
  } | null;
  lastActivityAt: string;
  unread: number;
};

function toSummary(
  user: CurrentUser,
  row: chatRepository.ConversationRow,
  avatars: Map<string, string>,
): ChatSummary {
  const isGroup = row.type === "group" || row.type === "announcements";
  return {
    id: row.id,
    type: row.type,
    name: isGroup ? row.title : row.peer ? fullName(row.peer.firstName, row.peer.lastName) : null,
    avatarUrl: !isGroup && row.peer?.avatarPath ? (avatars.get(row.peer.avatarPath) ?? null) : null,
    peerIsStaff: row.peer?.isStaff ?? false,
    peerId: isGroup ? null : (row.peer?.id ?? null),
    peerLastReadAt: isGroup ? null : (row.peer?.lastReadAt ?? null),
    muted: row.muted,
    coachId: row.coachId,
    topics: row.topicNames,
    topicIds: row.topicIds,
    memberCount: row.memberCount,
    readOnlyReason: row.readOnlyReason,
    lastMessage:
      row.lastMessageAt && (row.lastBody !== null || row.lastHasAttachment)
        ? {
            preview: row.lastBody ?? "",
            hasAttachment: row.lastHasAttachment,
            mine: row.lastSenderId === user.id,
            senderFirstName: row.lastSenderFirstName,
          }
        : null,
    lastActivityAt: row.lastMessageAt ?? row.createdAt,
    unread: row.unreadCount,
  };
}

async function summaries(
  user: CurrentUser,
  rows: chatRepository.ConversationRow[],
): Promise<ChatSummary[]> {
  const avatars = await avatarsRepository.createSignedAvatarUrls(
    rows.flatMap((row) => (row.peer?.avatarPath ? [row.peer.avatarPath] : [])),
  );
  return rows.map((row) => toSummary(user, row, avatars));
}

export type ChatList = {
  conversations: ChatSummary[];
  /** Nuove chat: staff e clienti In percorso (ST-03). */
  canStart: boolean;
  /** Gruppi e annunci li crea lo staff. */
  canCreateGroups: boolean;
  /** Segnalazioni da gestire, solo per lo staff (C-06). */
  openReports: number | null;
};

export async function getChatList(user: CurrentUser): Promise<ChatList> {
  const isStaff = user.role !== "client";
  const [rows, access, openReports] = await Promise.all([
    chatRepository.listConversations(),
    postsRepository.getBoardAccess(),
    isStaff ? chatRepository.countOpenReports() : Promise.resolve(null),
  ]);
  return {
    conversations: await summaries(user, rows),
    canStart: access.canPost,
    canCreateGroups: isStaff,
    openReports,
  };
}

export const getUnreadCount = chatRepository.countUnread;

/** Nuove chat: lo staff e i clienti In percorso, come per scrivere in bacheca (ST-03). */
export async function canStartChats(): Promise<boolean> {
  return (await postsRepository.getBoardAccess()).canPost;
}

export type ChatAttachment = {
  name: string;
  type: string;
  size: number;
  url: string | null;
  isImage: boolean;
};

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  mine: boolean;
  sender: { name: string | null; avatarUrl: string | null; isStaff: boolean };
  attachment: ChatAttachment | null;
};

async function toMessages(
  user: CurrentUser,
  rows: chatRepository.MessageRow[],
): Promise<ChatMessage[]> {
  const [avatars, files] = await Promise.all([
    avatarsRepository.createSignedAvatarUrls(
      rows.flatMap((row) => (row.senderAvatarPath ? [row.senderAvatarPath] : [])),
    ),
    chatRepository.createAttachmentUrls(
      rows.flatMap((row) => (row.attachment ? [row.attachment.path] : [])),
    ),
  ]);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    mine: row.senderId === user.id,
    sender: {
      name: row.senderFirstName === null ? null : fullName(row.senderFirstName, row.senderLastName),
      avatarUrl: row.senderAvatarPath ? (avatars.get(row.senderAvatarPath) ?? null) : null,
      isStaff: row.senderIsStaff,
    },
    attachment: row.attachment
      ? {
          name: row.attachment.name,
          type: row.attachment.type,
          size: row.attachment.size,
          url: files.get(row.attachment.path) ?? null,
          isImage: isImageType(row.attachment.type),
        }
      : null,
  }));
}

export type MessageCursor = { createdAt: string; id: string };

export type MessagePage = {
  /** Dal più vecchio al più recente. */
  messages: ChatMessage[];
  /** Per caricare i messaggi precedenti; null se non ce ne sono. */
  cursor: MessageCursor | null;
};

async function messagePage(
  user: CurrentUser,
  conversationId: string,
  before: MessageCursor | null,
  limit = CHAT_PAGE_SIZE,
): Promise<MessagePage> {
  const rows = await chatRepository.listMessages({ conversationId, before, limit: limit + 1 });
  const page = rows.slice(0, limit);
  const oldest = page.at(-1);
  return {
    messages: (await toMessages(user, page)).reverse(),
    cursor: rows.length > limit && oldest ? { createdAt: oldest.createdAt, id: oldest.id } : null,
  };
}

export type Conversation = {
  summary: ChatSummary;
  page: MessagePage;
  members: ChatPerson[];
  /** Lo staff modifica titolo e membri di gruppi e annunci. */
  canManage: boolean;
  /** Chi guarda: per "sta scrivendo" e la presenza online. */
  viewer: { id: string; firstName: string; isClient: boolean };
};

/** Una conversazione con l'ultimo blocco di messaggi; null se non è tra le proprie. */
export async function getConversation(
  user: CurrentUser,
  conversationId: string,
): Promise<Conversation | null> {
  const [row] = await chatRepository.listConversations(conversationId);
  if (!row) return null;
  const isGroup = row.type === "group" || row.type === "announcements";
  const [[summary], page, memberRows] = await Promise.all([
    summaries(user, [row]),
    messagePage(user, conversationId, null),
    isGroup ? chatRepository.listMembers(conversationId) : Promise.resolve([]),
  ]);
  if (!summary) return null;
  const members = await people(memberRows);
  return {
    summary,
    page,
    members,
    canManage: isGroup && user.role !== "client",
    viewer: { id: user.id, firstName: user.firstName, isClient: user.role === "client" },
  };
}

export async function getChatSummary(
  user: CurrentUser,
  conversationId: string,
): Promise<ChatSummary | null> {
  const [row] = await chatRepository.listConversations(conversationId);
  return row ? ((await summaries(user, [row]))[0] ?? null) : null;
}

export function loadOlderMessages(
  user: CurrentUser,
  input: { conversationId: string; cursor: MessageCursor; limit: number },
): Promise<MessagePage> {
  return messagePage(user, input.conversationId, input.cursor, input.limit);
}

/** Un messaggio solo: arrivato in tempo reale o appena inviato. */
export async function loadMessage(
  user: CurrentUser,
  conversationId: string,
  messageId: string,
): Promise<ChatMessage | null> {
  const rows = await chatRepository.listMessages({ conversationId, messageId, limit: 1 });
  return (await toMessages(user, rows))[0] ?? null;
}

export const markConversationRead = chatRepository.markRead;

async function people(rows: chatRepository.ChatPersonRow[]): Promise<ChatPerson[]> {
  const avatars = await avatarsRepository.createSignedAvatarUrls(
    rows.flatMap((row) => (row.avatarPath ? [row.avatarPath] : [])),
  );
  return rows.map((row) => ({
    id: row.id,
    name: fullName(row.firstName, row.lastName),
    avatarUrl: row.avatarPath ? (avatars.get(row.avatarPath) ?? null) : null,
    isStaff: row.isStaff,
  }));
}

export type ChatCandidate = ChatPerson & { conversationId: string | null };

/** "Nuova chat" e membri dei gruppi (C-01): coach e partecipanti attivi, per nome. */
export async function searchPeople(query: string): Promise<ChatCandidate[]> {
  const rows = await chatRepository.listCandidates(query, 200);
  const list = await people(rows);
  return list.map((person, index) => ({
    ...person,
    conversationId: rows[index]?.conversationId ?? null,
  }));
}

export const startDirectChat = chatRepository.startDirectChat;

export function createGroupChat(input: {
  type: GroupConversationType;
  title: string;
  memberIds: string[];
}) {
  return chatRepository.createGroupChat(input);
}

export const updateGroupChat = chatRepository.updateGroupChat;

export type AttachmentUpload = { path: string; signedUrl: string };

/**
 * Link per caricare un allegato dal browser (C-03): solo dove si può scrivere, nella cartella
 * della conversazione e di chi scrive. Il file si collega al messaggio all'invio.
 */
export async function prepareAttachment(
  user: CurrentUser,
  input: { conversationId: string; type: ChatAttachmentType },
): Promise<AttachmentUpload | null> {
  const summary = await getChatSummary(user, input.conversationId);
  if (!summary || summary.readOnlyReason) return null;
  const path = attachmentPath(input.conversationId, user.id, crypto.randomUUID(), input.type);
  const upload = await chatRepository.createAttachmentUpload(path);
  return upload.ok ? { path, signedUrl: upload.signedUrl } : null;
}

export async function sendMessage(
  user: CurrentUser,
  input: {
    conversationId: string;
    body: string;
    attachment: { path: string; name: string } | null;
  },
): Promise<chatRepository.ChatWriteResult<ChatMessage>> {
  const result = await chatRepository.sendMessage({ ...input, senderId: user.id });
  if (!result.ok) return result;
  const message = await loadMessage(user, input.conversationId, result.data);
  if (!message) return { ok: false, reason: "not_found" };
  return { ok: true, data: message };
}

export type OpenCoachChat = CoachChatRef & {
  id: string;
  name: string | null;
  firstName: string;
  avatarUrl: string | null;
  topics: string[];
};

/** Chat coach aperte del cliente, per "Chiedi come sbloccarlo" (V-03). */
export async function listOpenCoachChats(user: CurrentUser): Promise<OpenCoachChat[]> {
  const rows = (await chatRepository.listConversations()).filter(
    (row) => row.type === "coach" && row.coachId && row.readOnlyReason === null,
  );
  const list = await summaries(user, rows);
  return rows.flatMap((row, index) => {
    const chat = list[index];
    return chat && row.coachId
      ? [
          {
            id: chat.id,
            coachId: row.coachId,
            topicIds: chat.topicIds,
            name: chat.name,
            firstName: row.peer?.firstName ?? "",
            avatarUrl: chat.avatarUrl,
            topics: chat.topics,
          },
        ]
      : [];
  });
}

/** Indirizzo di una chat nell'area di chi guarda. */
export function chatHref(user: CurrentUser, conversationId?: string): string {
  const base = `${ROLE_AREA[user.role]}/chat`;
  return conversationId ? `${base}/${conversationId}` : base;
}

export function setConversationMuted(conversationId: string, muted: boolean) {
  return chatRepository.setMuted(conversationId, muted);
}

export function reportConversation(conversationId: string, reason: string) {
  return chatRepository.reportConversation(conversationId, reason);
}

export const resolveChatReport = chatRepository.resolveReport;

export type ChatReport = chatRepository.ChatReportRow;

/** Segnalazioni per lo staff (C-06): chi segnala, membri e motivo, mai i messaggi. */
export const listChatReports = chatRepository.listReports;

export type MessageMatch = {
  conversationId: string;
  messageId: string;
  /** Il testo intorno alla parola cercata. */
  excerpt: string;
  createdAt: string;
};

/** Ricerca nel testo dei messaggi delle proprie chat (C-05). */
export async function searchChatMessages(query: string): Promise<MessageMatch[]> {
  const rows = await chatRepository.searchMessages(query);
  return rows.map((row) => ({
    conversationId: row.conversationId,
    messageId: row.messageId,
    excerpt: excerptAround(row.body, query),
    createdAt: row.createdAt,
  }));
}

export type HomeCoachMessage = { chat: ChatSummary; message: ChatMessage };

/** Home del cliente (H-01): l'ultimo messaggio scritto da un coach di riferimento. */
export async function getHomeCoachMessage(user: CurrentUser): Promise<HomeCoachMessage | null> {
  const latest = await chatRepository.latestCoachMessage();
  if (!latest) return null;
  const [chat, message] = await Promise.all([
    getChatSummary(user, latest.conversationId),
    loadMessage(user, latest.conversationId, latest.messageId),
  ]);
  return chat && message ? { chat, message } : null;
}
