import { z } from "zod";

import { PASSWORD_MIN_LENGTH } from "@/lib/constants";

export const emailField = z
  .string()
  .trim()
  .min(1, "Inserisci l'email.")
  .max(254, "L'email è troppo lunga.")
  .pipe(z.email("Controlla l'email: sembra incompleta."));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Inserisci la password.").max(72, "La password è troppo lunga."),
  next: z.string().max(2000).optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const passwordRecoverySchema = z.object({ email: emailField });
export type PasswordRecoveryInput = z.infer<typeof passwordRecoverySchema>;

export const newPasswordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Usa almeno ${PASSWORD_MIN_LENGTH} caratteri.`)
  .max(72, "Usa al massimo 72 caratteri.");

export const resetPasswordSchema = z
  .object({
    password: newPasswordField,
    confirm: z.string().min(1, "Ripeti la password."),
  })
  .refine((values) => values.password === values.confirm, {
    path: ["confirm"],
    message: "Le due password non coincidono.",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
