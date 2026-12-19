import { z } from "zod";

import { CLIENT_PHASES, NOTE_MAX_LENGTH } from "@/lib/constants";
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

/** Data di nascita facoltativa, AAAA-MM-GG dal campo data: dal 1900 a oggi. */
// Accetta anche null: la Server Action riceve il valore già trasformato dal form.
export const birthDateField = z.null().or(
  z
    .string()
    .trim()
    .refine(
      (value) => {
        if (value === "") return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return (
          !Number.isNaN(date.getTime()) &&
          date.toISOString().startsWith(value) &&
          value >= "1900-01-01" &&
          value <= new Date().toISOString().slice(0, 10)
        );
      },
      { message: "Controlla la data di nascita." },
    )
    .transform((value) => (value === "" ? null : value)),
);

/** "Modifica" nei Dati del cliente (A-04). */
export const clientDetailsSchema = z.object({
  clientId: z.uuid(),
  firstName: firstNameField,
  lastName: lastNameField,
  phone: phoneField,
  email: emailField.transform((value) => value.toLowerCase()),
  birthDate: birthDateField,
});
export type ClientDetailsInput = z.input<typeof clientDetailsSchema>;
export type ClientDetailsOutput = z.output<typeof clientDetailsSchema>;

export const clientNoteSchema = z.object({
  clientId: z.uuid(),
  note: z.string().max(NOTE_MAX_LENGTH, `Usa al massimo ${NOTE_MAX_LENGTH} caratteri.`),
});
export type ClientNoteInput = z.input<typeof clientNoteSchema>;

export const clientCoachSchema = z.object({ clientId: z.uuid(), coachId: z.uuid() });

export const clientPhaseSchema = z.object({
  clientId: z.uuid(),
  phase: z.enum(CLIENT_PHASES),
});

export const clientAccountSchema = z.object({ clientId: z.uuid(), disabled: z.boolean() });
