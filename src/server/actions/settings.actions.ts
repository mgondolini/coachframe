"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { requireUser } from "@/server/services/auth.service";
import * as settingsService from "@/server/services/settings.service";
import { logoUploadSchema, settingsSchema } from "@/server/validation/settings.schema";

/**
 * "Salva impostazioni" (A-15, A-16): nome dell'app e logo facoltativo. Nome e logo si leggono
 * a ogni richiesta, quindi il cambio si vede subito in tutta l'app.
 */
export async function updateSettingsAction(formData: FormData): Promise<ActionResult> {
  await requireUser(["admin"]);
  const parsed = settingsSchema.safeParse({
    appName: formData.get("appName"),
    removeLogo: formData.get("removeLogo") === "true",
  });
  if (!parsed.success) return fail("common.errors.invalidInput");

  const file = formData.get("logo");
  let logo: { file: Blob; type: string } | null = null;
  if (file instanceof Blob && file.size > 0) {
    const checked = logoUploadSchema.safeParse(file);
    if (!checked.success) return fail("settings.errors.logoInvalid");
    logo = { file: checked.data, type: checked.data.type };
  }

  const result = await settingsService.updateBranding({
    appName: parsed.data.appName,
    logo,
    removeLogo: parsed.data.removeLogo,
  });
  if (!result.ok) return fail("settings.errors.notAllowed");

  // Nome e logo compaiono in ogni pagina: menu, titoli, accesso.
  revalidatePath("/", "layout");
  return ok();
}
