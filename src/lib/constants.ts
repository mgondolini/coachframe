/**
 * Costanti di dominio: solo i valori, che coincidono con gli enum del database. I tipi si
 * ricavano da qui; le etichette visibili sono in messages (es. clients.accountStatus.active).
 */

export const ROLES = ["admin", "coach", "client"] as const;
export type Role = (typeof ROLES)[number];

/** Ruoli dello staff: usano l'area /admin. */
export const STAFF_ROLES: readonly Role[] = ["admin", "coach"];

/** Ruoli che si possono dare a una persona del team (A-14). */
export const STAFF_ROLE_VALUES = ["coach", "admin"] as const;
export type StaffRole = (typeof STAFF_ROLE_VALUES)[number];

/** Lunghezza massima del nome dell'app (A-15). */
export const APP_NAME_MAX_LENGTH = 30;

/** Logo dello studio (A-16): lato minimo del file scelto e lato del quadrato salvato. */
export const LOGO_MIN_SIZE_PX = 512;
export const LOGO_SIZE_PX = 1024;
export const LOGO_INPUT_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const LOGO_MAX_BYTES = 10 * 1024 * 1024;

/** Area di destinazione di ogni ruolo dopo il login. */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin/clienti",
  coach: "/admin/clienti",
  client: "/app/bacheca",
};

/** Inizio degli indirizzi di ogni area: i link delle notifiche si completano da qui. */
export const ROLE_AREA: Record<Role, string> = {
  admin: "/admin",
  coach: "/admin",
  client: "/app",
};

export const ACCOUNT_STATUSES = ["active", "disabled"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** Lunghezza minima della password: la stessa di supabase/config.jsonc. */
export const PASSWORD_MIN_LENGTH = 8;

/** Stato dell'account cliente. "expired" non è nel database: si calcola dall'ultimo invito. */
export const CLIENT_ACCOUNT_STATUSES = [
  "to_invite",
  "invited",
  "expired",
  "active",
  "disabled",
] as const;
export type ClientAccountStatus = (typeof CLIENT_ACCOUNT_STATUSES)[number];

export const CLIENT_PHASES = ["in_progress", "paused", "completed"] as const;
export type ClientPhase = (typeof CLIENT_PHASES)[number];

/**
 * Stato del percorso nell'elenco clienti (A-01): la fase, oppure "In attesa di attivazione"
 * finché il cliente non ha un account. È indipendente dallo stato dell'account (ST-01).
 */
export const CLIENT_JOURNEYS = ["in_progress", "awaiting", "paused", "completed"] as const;
export type ClientJourney = (typeof CLIENT_JOURNEYS)[number];

/** Valori del filtro ?stato= nell'indirizzo dell'elenco clienti. */
export const CLIENT_JOURNEY_SLUGS: Record<ClientJourney, string> = {
  in_progress: "in-percorso",
  awaiting: "in-attesa",
  paused: "in-pausa",
  completed: "concluso",
};

export const NOTE_MAX_LENGTH = 5000;

/** Giorni di validità del link di invito (N-02). */
export const INVITE_VALIDITY_DAYS = 14;

/** Immagine del profilo (P-01): file di partenza e lato del quadrato salvato. */
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIZE_PX = 512;
export const AVATAR_INPUT_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif"] as const;

/** Moduli (A-09): nome e descrizione. */
export const MODULE_TITLE_MAX_LENGTH = 40;
export const MODULE_DESCRIPTION_MAX_LENGTH = 200;

/** Video (A-10): stato, titolo e nota per i clienti. */
export const VIDEO_STATUS_VALUES = ["published", "draft"] as const;
export type VideoStatus = (typeof VIDEO_STATUS_VALUES)[number];
export const VIDEO_TITLE_MAX_LENGTH = 120;
export const VIDEO_NOTE_MAX_LENGTH = 1000;

/** Palette dei temi (A-12): sei colori chiari, tutti con testo scuro sopra. */
export const TOPIC_COLORS = ["wisteria", "peach", "aqua", "butter", "sky", "rose"] as const;
export type TopicColor = (typeof TOPIC_COLORS)[number];
export const TOPIC_NAME_MAX_LENGTH = 30;

/** Bacheca (B-01, B-03): lunghezza del post, temi per post e post caricati alla volta. */
export const POST_MAX_LENGTH = 2000;
export const POST_TOPICS_MAX = 3;
export const FEED_PAGE_SIZE = 10;
/** Foto dei post: fino a 4, JPG, PNG o WebP fino a 10 MB ciascuna. */
export const POST_IMAGES_MAX = 4;
export const POST_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const POST_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PostImageType = (typeof POST_IMAGE_TYPES)[number];
export const POST_IMAGE_EXTENSIONS: Record<PostImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Commenti, menzioni e notifiche (B-04, B-05, NT-03). */
export const COMMENT_MAX_LENGTH = 2000;
export const MENTIONS_MAX = 10;
/** Commenti visibili sotto ogni post nell'elenco: gli altri con "Mostra tutti i commenti". */
export const COMMENTS_PREVIEW = 2;
export const NOTIFICATION_TYPES = [
  "mention",
  "post_comment",
  "chat_message",
  "chat_report",
  "new_video",
  "module_unlocked",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export const NOTIFICATIONS_LIST_SIZE = 20;
/** Interruttori delle push nel Profilo (NT-02): colonne di notification_preferences. */
export const NOTIFICATION_PREFERENCES = [
  "chat_messages",
  "mentions_comments",
  "new_videos",
  "unlocked_modules",
] as const;
export type NotificationPreference = (typeof NOTIFICATION_PREFERENCES)[number];
/** Nome leggibile del dispositivo con le push ("iPhone", "Chrome su Windows"). */
export const PUSH_DEVICE_NAME_MAX = 60;

/** Chat (C-01…C-05): tipi di conversazione, messaggi, allegati e blocchi caricati. */
export const CONVERSATION_TYPES = ["coach", "direct", "group", "announcements"] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];
export const GROUP_CONVERSATION_TYPES = ["group", "announcements"] as const;
export type GroupConversationType = (typeof GROUP_CONVERSATION_TYPES)[number];
/** Perché una chat è in sola lettura: lo calcola il database. */
export const CHAT_READ_ONLY_REASONS = [
  "announcements",
  "former_coach",
  "stopped",
  "no_peer",
] as const;
export type ChatReadOnlyReason = (typeof CHAT_READ_ONLY_REASONS)[number];
export const MESSAGE_MAX_LENGTH = 2000;
export const CHAT_TITLE_MAX_LENGTH = 80;
export const CHAT_PAGE_SIZE = 30;
/** Motivo facoltativo della segnalazione di una chat (C-06). */
export const CHAT_REPORT_REASON_MAX_LENGTH = 500;
/** "Sta scrivendo": quanto resta visibile dopo l'ultimo tasto, e ogni quanto si ripete. */
export const CHAT_TYPING_TIMEOUT_MS = 4000;
export const CHAT_TYPING_THROTTLE_MS = 2000;
export const CHAT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const CHAT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const CHAT_ATTACHMENT_TYPES = [...CHAT_IMAGE_TYPES, "application/pdf"] as const;
export type ChatAttachmentType = (typeof CHAT_ATTACHMENT_TYPES)[number];
