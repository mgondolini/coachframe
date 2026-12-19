/**
 * Finestra per WhatsApp aperta subito al clic: se si aspettasse la risposta del server,
 * il browser la bloccherebbe come popup. Quando il link è pronto, ci si naviga dentro.
 */
export type WhatsAppWindow = {
  /** Apre il link nella finestra. Restituisce false se il browser l'ha bloccata. */
  open: (url: string) => boolean;
  close: () => void;
};

export function prepareWhatsAppWindow(): WhatsAppWindow {
  const popup = window.open("", "_blank");
  return {
    open(url) {
      if (!popup || popup.closed) return false;
      popup.opener = null;
      popup.location.href = url;
      return true;
    },
    close() {
      popup?.close();
    },
  };
}
