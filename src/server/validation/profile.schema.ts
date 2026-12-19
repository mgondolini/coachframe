import { z } from "zod";

import { emailField, resetPasswordSchema } from "@/server/validation/auth.schema";
import { firstNameField, lastNameField, phoneField } from "@/server/validation/clients.schema";

export const profileNamesSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
});
export type ProfileNamesInput = z.input<typeof profileNamesSchema>;

export const changeEmailSchema = z.object({ email: emailField });
export type ChangeEmailInput = z.input<typeof changeEmailSchema>;

export const changePasswordSchema = resetPasswordSchema;

/** Cellulare dello staff (link "Chiedi alla coach"): facoltativo, vuoto lo toglie. */
export const staffPhoneSchema = z.object({
  // Accetta anche null: la Server Action riceve il valore già trasformato dal form.
  phone: z
    .string()
    .nullable()
    .transform((value) => (value ?? "").trim() || null)
    .pipe(phoneField.nullable()),
});
export type StaffPhoneInput = z.input<typeof staffPhoneSchema>;
export type StaffPhoneOutput = z.output<typeof staffPhoneSchema>;
