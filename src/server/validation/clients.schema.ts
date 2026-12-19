import { z } from "zod";

import { normalizePhone } from "@/lib/phone";
import { emailField } from "@/server/validation/auth.schema";

export const firstNameField = z
  .string()
  .trim()
  .min(1, "Inserisci il nome.")
  .max(50, "Usa al massimo 50 caratteri.");

export const lastNameField = z
  .string()
  .trim()
  .min(1, "Inserisci il cognome.")
  .max(50, "Usa al massimo 50 caratteri.");

/** Cellulare: accetta spazi e trattini, lo salva come +39… (vedi normalizePhone). */
export const phoneField = z
  .string()
  .trim()
  .min(1, "Inserisci il cellulare.")
  .refine((value) => normalizePhone(value) !== null, {
    message: "Controlla il numero: es. 333 123 4567 oppure +41 79 123 45 67.",
  })
  .transform((value) => normalizePhone(value) as string);

export const newClientSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
  phone: phoneField,
  email: emailField.transform((value) => value.toLowerCase()),
  coachId: z.uuid().optional(),
});
export type NewClientInput = z.input<typeof newClientSchema>;

export const clientIdSchema = z.uuid();
