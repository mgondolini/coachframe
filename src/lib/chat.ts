import { CHAT_IMAGE_TYPES, type ChatAttachmentType } from "@/lib/constants";

/** Estensione del file salvato nello storage, dal tipo (il nome scelto resta nel messaggio). */
export function attachmentExtension(type: ChatAttachmentType): string {
  switch (type) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "pdf";
  }
}

export function isImageType(type: string): boolean {
  return (CHAT_IMAGE_TYPES as readonly string[]).includes(type);
}

/** Percorso nel bucket chat-attachments: <conversazione>/<mittente>/<file>. */
export function attachmentPath(
  conversationId: string,
  senderId: string,
  fileId: string,
  type: ChatAttachmentType,
): string {
  return `${conversationId}/${senderId}/${fileId}.${attachmentExtension(type)}`;
}

/** Giorno di calendario a Roma (AAAA-MM-GG), per separare i messaggi per giorno. */
export function romeDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** Oggi, ieri, o un altro giorno: per l'etichetta sopra i messaggi e l'ora nell'elenco. */
export function relativeDay(iso: string, now: Date = new Date()): "today" | "yesterday" | "other" {
  const day = romeDay(iso);
  if (day === romeDay(now.toISOString())) return "today";
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return day === romeDay(yesterday.toISOString()) ? "yesterday" : "other";
}

/** Messaggi in ordine, senza doppioni: quelli arrivati in tempo reale e quelli già caricati. */
export function mergeMessages<T extends { id: string; createdAt: string }>(
  current: T[],
  incoming: T[],
): T[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id),
  );
}
