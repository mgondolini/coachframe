/**
 * Notifiche (NT-03): il database salva un link relativo all'area, come "bacheca/post/<id>" o
 * "chat/<id>". Qui diventa un indirizzo dell'area di chi lo apre (/app o /admin).
 */

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const LINK_PATTERN = new RegExp(`^(bacheca/post/${UUID}(\\?commento=${UUID})?|chat/${UUID})$`);
/** Le segnalazioni delle chat (C-06) si gestiscono solo nell'area admin. */
const STAFF_LINKS = new Set(["chat/segnalazioni"]);
/** Nuovo video e modulo sbloccato portano alle pagine video del cliente. */
const CLIENT_LINK_PATTERN = new RegExp(`^video/(guarda/)?${UUID}$`);

/** Indirizzo della notifica nell'area indicata; null se il link non è uno di quelli noti. */
export function notificationHref(areaPath: string, link: string): string | null {
  if (STAFF_LINKS.has(link)) return areaPath === "/admin" ? `${areaPath}/${link}` : null;
  if (CLIENT_LINK_PATTERN.test(link)) return areaPath === "/app" ? `${areaPath}/${link}` : null;
  return LINK_PATTERN.test(link) ? `${areaPath}/${link}` : null;
}

/**
 * Video o modulo citato da una notifica "nuovo video" (video/guarda/<video>) o "modulo
 * sbloccato" (video/<modulo>), per mostrarne il nome.
 */
export function notificationSubjectId(type: string, link: string): string | null {
  if (!CLIENT_LINK_PATTERN.test(link)) return null;
  if (type === "new_video" && link.startsWith("video/guarda/")) return link.slice(13);
  if (type === "module_unlocked" && !link.startsWith("video/guarda/")) return link.slice(6);
  return null;
}
