import "server-only";

import { getTranslations } from "next-intl/server";

import { whatsAppUrl } from "@/lib/phone";
import { coachContact, listMyCoachContacts } from "@/server/services/coaches.service";

/**
 * Link "Chiedi come sbloccarlo" per ogni modulo (V-03): WhatsApp verso il coach di riferimento
 * del tema del modulo, con il messaggio già scritto. Senza tema, o se quel coach non ha un
 * cellulare, il primo coach di riferimento che ce l'ha. null se nessuno ha un cellulare.
 */
export async function askCoachLinks(): Promise<
  (module: string, topicId: string | null) => string | null
> {
  const [coaches, t] = await Promise.all([listMyCoachContacts(), getTranslations("whatsapp")]);
  return (module, topicId) => {
    const coach = coachContact(coaches, topicId);
    if (!coach) return null;
    return whatsAppUrl(coach.phone, t("unlockRequest", { coach: coach.firstName, module }));
  };
}
