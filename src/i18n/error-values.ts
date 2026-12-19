import { AVATAR_MAX_BYTES, NOTE_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";

/** Valori dei segnaposto nei messaggi d'errore, es. {min} in validation.passwordTooShort. */
export const ERROR_VALUES = {
  passwordMin: PASSWORD_MIN_LENGTH,
  noteMax: NOTE_MAX_LENGTH,
  avatarMaxMb: AVATAR_MAX_BYTES / (1024 * 1024),
};
