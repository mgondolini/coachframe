import "server-only";

import { getTranslations } from "next-intl/server";

import { whatsAppUrl } from "@/lib/phone";
import { getMyCoachContact } from "@/server/services/clients.service";

/**
 * Link "Chiedi alla coach come sbloccarlo" per ogni modulo: WhatsApp verso la coach di
 * riferimento, con il messaggio già scritto. null se la coach non ha un cellulare.
 */
export async function askCoachLinks(): Promise<(module: string) => string | null> {
  const [coach, t] = await Promise.all([getMyCoachContact(), getTranslations("whatsapp")]);
  if (!coach?.phone) return () => null;
  const { phone, firstName } = coach;
  return (module) => whatsAppUrl(phone, t("unlockRequest", { coach: firstName, module }));
}
