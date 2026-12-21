/**
 * Evento del browser quando una chat è stata letta, o è arrivato un messaggio: il badge del
 * menu e l'elenco delle chat si aggiornano senza ricaricare la pagina.
 */
export const CHAT_CHANGED_EVENT = "coachframe:chat-changed";

export function notifyChatChanged() {
  window.dispatchEvent(new Event(CHAT_CHANGED_EVENT));
}
