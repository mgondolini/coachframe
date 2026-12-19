import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import { APP_NAME_MAX_LENGTH } from "@/lib/constants";

/** Nome dell'app (A-15): da 1 a 30 caratteri. */
export const appNameField = z
  .string()
  .trim()
  .min(1, errorKey("validation.appNameRequired"))
  .max(APP_NAME_MAX_LENGTH, errorKey("validation.appNameTooLong"));

export const settingsSchema = z.object({
  appName: appNameField,
  removeLogo: z.boolean(),
});
export type SettingsInput = z.input<typeof settingsSchema>;

/** Logo già ritagliato nel browser (A-16): quadrato, PNG, JPEG o WebP. */
export const LOGO_UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const LOGO_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

export const logoUploadSchema = z
  .instanceof(Blob)
  .refine((file) => file.size > 0 && file.size <= LOGO_UPLOAD_MAX_BYTES)
  .refine((file) => (LOGO_UPLOAD_TYPES as readonly string[]).includes(file.type));

/** Solo il nome, per il modulo nel browser: il logo si sceglie a parte. */
export const appNameSchema = z.object({ appName: appNameField });
export type AppNameInput = z.input<typeof appNameSchema>;
