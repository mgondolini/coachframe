/**
 * Numeri di cellulare. Si salvano in formato internazionale (+393331234567), che serve al
 * link wa.me. Un numero italiano scritto senza prefisso riceve +39.
 */

/** Normalizza il numero o restituisce null se non è valido. */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[+0-9\s().-]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (/^\(?\+/.test(trimmed)) {
    // già internazionale
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (/^3\d{8,9}$/.test(digits)) {
    // cellulare italiano senza prefisso
    digits = `39${digits}`;
  } else {
    return null;
  }

  return /^[1-9]\d{6,14}$/.test(digits) ? `+${digits}` : null;
}

/** Numero leggibile: +39 333 123 4567 per l'Italia, altrimenti com'è. */
export function formatPhone(phone: string): string {
  const match = /^\+39(\d{3})(\d{3})(\d{3,4})$/.exec(phone);
  return match ? `+39 ${match[1]} ${match[2]} ${match[3]}` : phone;
}

/** Messaggio dell'invito (N-05: solo nome dell'app e link). */
export function inviteMessage(firstName: string, appName: string, link: string): string {
  return `Ciao ${firstName}, ecco il tuo link personale per entrare in ${appName}: ${link}`;
}

/** Link wa.me che apre WhatsApp verso il numero con il messaggio già scritto. */
export function whatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
