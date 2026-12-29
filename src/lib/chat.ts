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
/**
 * Il messaggio segue uno della stessa persona nello stesso giorno: su telefono si attacca al
 * precedente. Un account cancellato (id null) non si unisce mai.
 */
export function continuesPrevious(
  previous: { createdAt: string; sender: { id: string | null } } | undefined,
  message: { createdAt: string; sender: { id: string | null } },
): boolean {
  return (
    previous !== undefined &&
    message.sender.id !== null &&
    previous.sender.id === message.sender.id &&
    romeDay(previous.createdAt) === romeDay(message.createdAt)
  );
}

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

/** Un pezzo del messaggio intorno al testo cercato, per mostrarlo nell'elenco. */
export function excerptAround(body: string, query: string, radius = 40): string {
  const flat = body.replace(/\s+/g, " ").trim();
  const at = flat.toLocaleLowerCase("it").indexOf(query.trim().toLocaleLowerCase("it"));
  if (at < 0 || flat.length <= radius * 2) return flat.slice(0, radius * 2);
  const start = Math.max(0, at - radius);
  const end = Math.min(flat.length, at + query.trim().length + radius);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end)}${end < flat.length ? "…" : ""}`;
}

/**
 * Spunta "Letto" (C-04): l'ultimo dei propri messaggi che l'altra persona ha già letto,
 * cioè scritto prima della sua ultima lettura. null se non ne ha letto nessuno.
 */
export function lastReadMessageId(
  messages: { id: string; createdAt: string; mine: boolean }[],
  peerLastReadAt: string | null,
): string | null {
  if (!peerLastReadAt) return null;
  const readAt = Date.parse(peerLastReadAt);
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.mine && Date.parse(message.createdAt) <= readAt) return message.id;
  }
  return null;
}
