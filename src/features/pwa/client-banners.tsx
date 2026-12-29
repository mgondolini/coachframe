import { connection } from "next/server";

import { getPushPublicKey } from "@/server/services/notifications.service";
import { getAppName } from "@/server/services/settings.service";

import { InstallBanner } from "./install-banner";
import { PushPromptBanner } from "./push-prompt-banner";

/**
 * Banner in cima alla prima pagina del cliente (NF-02, NT-02): dal browser del telefono si
 * propone l'installazione; nell'app installata, dalla seconda visita, le notifiche. Mai tutti
 * e due insieme: l'installazione esclude l'app installata, le notifiche la richiedono.
 */
export async function ClientBanners() {
  const appName = await getAppName();
  return (
    // Senza banner il contenitore è vuoto e sparisce (empty:hidden).
    <div className="mb-6 flex flex-col gap-4 empty:hidden">
      <InstallBanner appName={appName} installHref="/app/installa" />
      <PushPromptBanner publicKey={getPushPublicKey()} audience="client" />
    </div>
  );
}

/** Banner delle notifiche in cima alla prima pagina dello staff (Clienti), anche su computer. */
export async function StaffBanners() {
  // La chiave si legge a ogni richiesta, non durante la build.
  await connection();
  return (
    <div className="mb-6 flex flex-col gap-4 empty:hidden">
      <PushPromptBanner publicKey={getPushPublicKey()} audience="staff" />
    </div>
  );
}
