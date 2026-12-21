import { z } from "zod";

import { INVITE_TOKEN_PATTERN } from "@/lib/invites-token-pattern";
import {
  confirmPasswordField,
  emailField,
  newPasswordField,
  passwordsMatch,
} from "@/server/validation/auth.schema";
import { firstNameField, lastNameField } from "@/server/validation/clients.schema";
import { errorKey } from "@/i18n/keys";
import type { ErrorKey } from "@/i18n/keys";

/** Campi di testo della registrazione da invito. L'immagine si controlla a parte. */
export const acceptInviteSchema = z
  .object({
    token: z.string().regex(INVITE_TOKEN_PATTERN),
    firstName: firstNameField,
    lastName: lastNameField,
    email: emailField,
    password: newPasswordField,
    confirm: confirmPasswordField,
    /** Consenso all'informativa privacy (NF-05): obbligatorio. */
    privacy: z.boolean().refine((value) => value, errorKey("validation.privacyRequired")),
  })
  .refine(...passwordsMatch);
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>;

/** Immagine già ritagliata nel browser: quadrata, 512 px, JPEG, PNG o WebP. */
export const AVATAR_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

export const avatarUploadSchema = z
  .instanceof(Blob, { message: errorKey("validation.avatarRequired") })
  .refine((file) => file.size > 0, errorKey("validation.avatarRequired"))
  .refine((file) => file.size <= AVATAR_UPLOAD_MAX_BYTES, errorKey("validation.avatarTooLarge"))
  .refine(
    (file) => (AVATAR_UPLOAD_TYPES as readonly string[]).includes(file.type),
    errorKey("validation.avatarType"),
  );

const AVATAR_ERRORS = [
  "validation.avatarRequired",
  "validation.avatarTooLarge",
  "validation.avatarType",
] as const;

/** Codice d'errore dell'immagine dal primo problema trovato da Zod. */
export function avatarError(message: string | undefined): ErrorKey {
  return AVATAR_ERRORS.find((key) => key === message) ?? "validation.avatarInvalid";
}

/** Nuova password dal link di WhatsApp (N-02). */
export const inviteNewPasswordSchema = z
  .object({
    token: z.string().regex(INVITE_TOKEN_PATTERN),
    password: newPasswordField,
    confirm: confirmPasswordField,
  })
  .refine(...passwordsMatch);
export type InviteNewPasswordInput = z.input<typeof inviteNewPasswordSchema>;
