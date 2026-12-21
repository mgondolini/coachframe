import { z } from "zod";

import { errorKey } from "@/i18n/keys";
import { MODULE_DESCRIPTION_MAX_LENGTH, MODULE_TITLE_MAX_LENGTH } from "@/lib/constants";

/** Nuovo modulo o sottomodulo, e modifica (A-09). */
export const moduleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, errorKey("validation.moduleTitleRequired"))
    .max(MODULE_TITLE_MAX_LENGTH, errorKey("validation.moduleTitleTooLong")),
  description: z
    .string()
    .trim()
    .max(MODULE_DESCRIPTION_MAX_LENGTH, errorKey("validation.moduleDescriptionTooLong")),
  alwaysIncluded: z.boolean(),
  /** Tema del modulo principale, facoltativo. */
  topicId: z.uuid().nullable(),
});
export type ModuleInput = z.input<typeof moduleSchema>;
export type ModuleOutput = z.output<typeof moduleSchema>;

export const createModuleSchema = moduleSchema.extend({ parentId: z.uuid().nullable() });
export const updateModuleSchema = moduleSchema.extend({ moduleId: z.uuid() });
export const moduleIdSchema = z.uuid();

/** Nuovo ordine dei moduli fratelli (A-08). */
export const reorderModulesSchema = z.object({
  parentId: z.uuid().nullable(),
  ids: z.array(z.uuid()).min(1).max(200),
});

/** Interruttore Sbloccato/Bloccato di un modulo per un cliente (A-06). */
export const moduleAccessSchema = z.object({
  clientId: z.uuid(),
  moduleId: z.uuid(),
  unlocked: z.boolean(),
});
