import { z } from "zod";

import { INVITE_TOKEN_PATTERN } from "@/lib/invites-token-pattern";
import { emailField, newPasswordField } from "@/server/validation/auth.schema";
import { firstNameField, lastNameField } from "@/server/validation/clients.schema";

/** Campi di testo della registrazione da invito. L'immagine si controlla a parte. */
export const acceptInviteSchema = z
  .object({
    token: z.string().regex(INVITE_TOKEN_PATTERN),
    firstName: firstNameField,
    lastName: lastNameField,
    email: emailField,
    password: newPasswordField,
    confirm: z.string().min(1, "Ripeti la password."),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    message: "Le due password non coincidono.",
  });
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>;

/** Immagine già ritagliata nel browser: quadrata, 512 px, JPEG, PNG o WebP. */
export const AVATAR_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

export const avatarUploadSchema = z
  .instanceof(Blob, { message: "Aggiungi l'immagine del profilo." })
  .refine((file) => file.size > 0, "Aggiungi l'immagine del profilo.")
  .refine((file) => file.size <= AVATAR_UPLOAD_MAX_BYTES, "L'immagine è troppo pesante.")
  .refine(
    (file) => (AVATAR_UPLOAD_TYPES as readonly string[]).includes(file.type),
    "Usa un'immagine JPG o PNG.",
  );

/** Nuova password dal link di WhatsApp (N-02). */
export const inviteNewPasswordSchema = z
  .object({
    token: z.string().regex(INVITE_TOKEN_PATTERN),
    password: newPasswordField,
    confirm: z.string().min(1, "Ripeti la password."),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    message: "Le due password non coincidono.",
  });
export type InviteNewPasswordInput = z.input<typeof inviteNewPasswordSchema>;
