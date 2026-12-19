/** Utenti creati da global-setup per i test e2e. Solo per il database locale o di CI. */
export const E2E_PASSWORD = "e2e-password-123";

export const E2E_USERS = {
  admin: { email: "admin.e2e@coachframe.test", firstName: "Ada" },
  client: { email: "cliente.e2e@coachframe.test", firstName: "Carla" },
  disabled: { email: "disattivato.e2e@coachframe.test", firstName: "Dario" },
  recovery: { email: "recupero.e2e@coachframe.test", firstName: "Rita" },
  profile: { email: "profilo.e2e@coachframe.test", firstName: "Paola" },
} as const;

/** Mailpit di Supabase locale: raccoglie le email inviate in sviluppo e in CI. */
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:55324";

/** Cellulari dei clienti creati nei test: prefisso riservato, ripulito da global-setup. */
export const E2E_PHONE_PREFIX = "+39399";
/** Email degli account creati dagli inviti nei test. */
export const E2E_INVITE_EMAIL_DOMAIN = "invito.e2e.coachframe.test";
