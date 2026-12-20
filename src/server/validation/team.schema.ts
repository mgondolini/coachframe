import { z } from "zod";

import { STAFF_ROLE_VALUES } from "@/lib/constants";
import { firstNameField, lastNameField, phoneField } from "@/server/validation/clients.schema";

/** "Invita una coach" (A-14): nome, cognome, cellulare e ruolo. */
export const inviteCoachSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
  phone: phoneField,
  role: z.enum(STAFF_ROLE_VALUES),
});
export type InviteCoachInput = z.input<typeof inviteCoachSchema>;

export const staffInviteIdSchema = z.uuid();

export const staffStatusSchema = z.object({ userId: z.uuid(), disabled: z.boolean() });

export const staffMemberIdSchema = z.uuid();

/** "Temi seguiti" di un coach (A-13): da zero a tutti i temi attivi. */
export const coachTopicsSchema = z.object({
  coachId: z.uuid(),
  topicIds: z.array(z.uuid()).max(50),
});
