import { z } from "zod";

import { emailField, resetPasswordSchema } from "@/server/validation/auth.schema";
import { firstNameField, lastNameField } from "@/server/validation/clients.schema";

export const profileNamesSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
});
export type ProfileNamesInput = z.input<typeof profileNamesSchema>;

export const changeEmailSchema = z.object({ email: emailField });
export type ChangeEmailInput = z.input<typeof changeEmailSchema>;

export const changePasswordSchema = resetPasswordSchema;
