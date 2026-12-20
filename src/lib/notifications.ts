/**
 * Notifiche (NT-03): il database salva un link relativo all'area, come "bacheca/post/<id>".
 * Qui diventa un indirizzo dell'area di chi lo apre (/app o /admin).
 */

const LINK_PATTERN = /^bacheca\/post\/[0-9a-f-]{36}(\?commento=[0-9a-f-]{36})?$/;

/** Indirizzo della notifica nell'area indicata; null se il link non è uno di quelli noti. */
export function notificationHref(areaPath: string, link: string): string | null {
  return LINK_PATTERN.test(link) ? `${areaPath}/${link}` : null;
}
