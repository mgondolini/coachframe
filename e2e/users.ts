/** Utenti creati da global-setup per i test e2e. Solo per il database locale o di CI. */
export const E2E_PASSWORD = "e2e-password-123";

export const E2E_USERS = {
  admin: { email: "admin.e2e@coachframe.test", firstName: "Ada" },
  client: { email: "cliente.e2e@coachframe.test", firstName: "Carla" },
  disabled: { email: "disattivato.e2e@coachframe.test", firstName: "Dario" },
  recovery: { email: "recupero.e2e@coachframe.test", firstName: "Rita" },
  profile: { email: "profilo.e2e@coachframe.test", firstName: "Paola" },
  coach: { email: "coach.e2e@coachframe.test", firstName: "Cora" },
  // Clienti attivi con la loro scheda, uno per test: i test girano in parallelo.
  detail: { email: "scheda.e2e@coachframe.test", firstName: "Sofia" },
  toggle: { email: "sospesa.e2e@coachframe.test", firstName: "Dora" },
  newPassword: { email: "nuovapassword.e2e@coachframe.test", firstName: "Nadia" },
  emailChange: { email: "cambioemail.e2e@coachframe.test", firstName: "Elena" },
  // Coach del Team (ST-06): una senza clienti da disattivare, una con un cliente di riferimento.
  freeCoach: { email: "coachlibera.e2e@coachframe.test", firstName: "Lia" },
  busyCoach: { email: "coachoccupata.e2e@coachframe.test", firstName: "Bice" },
  // Coach senza clienti che il test del Team elimina: global-setup la ricrea a ogni giro.
  deletableCoach: { email: "eliminabile.e2e@coachframe.test", firstName: "Elsa" },
  // Cliente attivo per i controlli di accesso ai video (S-02).
  viewer: { email: "spettatrice.e2e@coachframe.test", firstName: "Vera" },
  // Cliente attiva per l'area Video (V-01…V-08).
  watcher: { email: "guarda.e2e@coachframe.test", firstName: "Wanda" },
  // Bacheca (B-01…B-07, S-04): una cliente che scrive e una In pausa che legge soltanto.
  poster: { email: "bacheca.e2e@coachframe.test", firstName: "Gaia" },
  pausedReader: { email: "pausa.e2e@coachframe.test", firstName: "Ilaria" },
  // Notifiche push (NT-02): una cliente con le push attive.
  pusher: { email: "push.e2e@coachframe.test", firstName: "Pia" },
  // Pagina del modulo divisa in sezioni (V-02).
  learner: { email: "sezioni.e2e@coachframe.test", firstName: "Lea" },
} as const;

/** Coach del Team creati da global-setup. */
export const E2E_TEAM_COACHES = ["freeCoach", "busyCoach", "deletableCoach"] as const;
/** Cliente senza account seguito da busyCoach. */
export const E2E_BUSY_COACH_CLIENT_PHONE = "+393990000005";

/** Clienti attivi creati da global-setup, con il cellulare nel prefisso dei test. */
export const E2E_ACTIVE_CLIENTS = {
  detail: "+393990000001",
  toggle: "+393990000002",
  newPassword: "+393990000003",
  emailChange: "+393990000004",
  viewer: "+393990000006",
  watcher: "+393990000007",
  poster: "+393990000008",
  pausedReader: "+393990000009",
  pusher: "+393990000010",
  learner: "+393990000011",
} as const;

/** Mailpit di Supabase locale: raccoglie le email inviate in sviluppo e in CI. */
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:55324";

/** Cellulari dei clienti creati nei test: prefisso riservato, ripulito da global-setup. */
export const E2E_PHONE_PREFIX = "+39399";
/** Email degli account creati dagli inviti nei test. */
export const E2E_INVITE_EMAIL_DOMAIN = "invito.e2e.coachframe.test";

/** Moduli e temi creati dai test: nomi con questo prefisso, ripuliti da global-setup. */
export const E2E_MODULE_PREFIX = "E2E ";

/** oEmbed finto di YouTube per i test (vedi global-setup): risponde a qualsiasi video. */
export const E2E_OEMBED_PORT = 55398;
/** Id che l'oEmbed finto tratta come video privato (401). */
export const E2E_PRIVATE_VIDEO_ID = "privato0000";
/** Id che l'oEmbed finto tratta come video rimosso (404). */
export const E2E_REMOVED_VIDEO_ID = "rimosso0000";
