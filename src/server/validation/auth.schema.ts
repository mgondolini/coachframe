import { z } from "zod";

import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { errorKey } from "@/i18n/keys";

export const emailField = z
  .string()
  .trim()
  .min(1, errorKey("validation.emailRequired"))
  .max(254, errorKey("validation.emailTooLong"))
  .pipe(z.email(errorKey("validation.emailInvalid")));

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, errorKey("validation.passwordRequired"))
    .max(72, errorKey("validation.passwordTooLong")),
  next: z.string().max(2000).optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const passwordRecoverySchema = z.object({ email: emailField });
export type PasswordRecoveryInput = z.infer<typeof passwordRecoverySchema>;

export const newPasswordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, errorKey("validation.passwordTooShort"))
  .max(72, errorKey("validation.newPasswordTooLong"));

export const confirmPasswordField = z.string().min(1, errorKey("validation.confirmRequired"));

/** Le due password coincidono: errore sul campo di conferma. */
const samePassword = (values: { password: string; confirm: string }) =>
  values.password === values.confirm;
export const passwordsMatch: [typeof samePassword, { path: string[]; message: string }] = [
  samePassword,
  { path: ["confirm"], message: errorKey("validation.passwordsDiffer") },
];

export const resetPasswordSchema = z
  .object({
    password: newPasswordField,
    confirm: confirmPasswordField,
  })
  .refine(...passwordsMatch);
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
