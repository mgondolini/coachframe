import { z } from "zod";

import { CLIENT_PHASES, NOTE_MAX_LENGTH } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";
import { emailField } from "@/server/validation/auth.schema";
import { errorKey } from "@/i18n/keys";

export const firstNameField = z
  .string()
  .trim()
  .min(1, errorKey("validation.firstNameRequired"))
  .max(50, errorKey("validation.nameTooLong"));

export const lastNameField = z
  .string()
  .trim()
  .min(1, errorKey("validation.lastNameRequired"))
  .max(50, errorKey("validation.nameTooLong"));

/** Cellulare: accetta spazi e trattini, lo salva come +39… (vedi normalizePhone). */
export const phoneField = z
  .string()
  .trim()
  .min(1, errorKey("validation.phoneRequired"))
  .refine((value) => normalizePhone(value) !== null, {
    message: errorKey("validation.phoneInvalid"),
  })
  .transform((value) => normalizePhone(value) as string);

/**
 * Email facoltativa (A-02): vuota diventa null, altrimenti valida e in minuscolo.
 * Accetta anche null: la Server Action riceve il valore già trasformato dal form.
 */
export const optionalEmailField = z
  .string()
  .nullable()
  .transform((value) => (value ?? "").trim())
  .pipe(
    z
      .string()
      .max(254, errorKey("validation.emailTooLong"))
      .refine((value) => value === "" || z.email().safeParse(value).success, {
        message: errorKey("validation.emailInvalid"),
      }),
  )
  .transform((value) => (value === "" ? null : value.toLowerCase()));

/**
 * "Aggiungi cliente" (A-02): lo stesso schema per il form e per le Server Actions
 * createClientAction e createClientAndInviteAction. Chi lo crea diventa coach di riferimento per i temi che segue.
 */
export const addClientSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
  phone: phoneField,
  email: optionalEmailField,
});
export type AddClientInput = z.input<typeof addClientSchema>;
export type AddClientOutput = z.output<typeof addClientSchema>;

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
      { message: errorKey("validation.birthDateInvalid") },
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
  note: z.string().max(NOTE_MAX_LENGTH, errorKey("validation.noteTooLong")),
});
export type ClientNoteInput = z.input<typeof clientNoteSchema>;

/** Coach di riferimento per un tema (ST-05): un coach per cliente e tema. */
export const clientCoachSchema = z.object({
  clientId: z.uuid(),
  topicId: z.uuid(),
  coachId: z.uuid(),
});

export const removeClientCoachSchema = z.object({ clientId: z.uuid(), topicId: z.uuid() });

export const clientPhaseSchema = z.object({
  clientId: z.uuid(),
  phase: z.enum(CLIENT_PHASES),
});

export const clientAccountSchema = z.object({ clientId: z.uuid(), disabled: z.boolean() });
