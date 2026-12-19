"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as authService from "@/server/services/auth.service";
import * as profileService from "@/server/services/profile.service";
import { avatarUploadSchema } from "@/server/validation/invites.schema";
import {
  changeEmailSchema,
  changePasswordSchema,
  profileNamesSchema,
} from "@/server/validation/profile.schema";

const INVALID_INPUT = "Controlla i campi evidenziati e riprova.";

export async function updateNamesAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = profileNamesSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  await profileService.updateNames(user, parsed.data.firstName, parsed.data.lastName);
  revalidatePath("/app", "layout");
  return ok();
}

export async function updateAvatarAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const avatar = avatarUploadSchema.safeParse(formData.get("avatar"));
  if (!avatar.success) {
    return fail(avatar.error.issues[0]?.message ?? "Controlla l'immagine del profilo.");
  }
  await profileService.replaceAvatar(user, avatar.data, avatar.data.type);
  revalidatePath("/app", "layout");
  return ok();
}

export async function changeEmailAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = changeEmailSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  if (parsed.data.email.toLowerCase() === user.email.toLowerCase()) {
    return fail("È già la tua email.");
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await profileService.changeEmail(parsed.data.email, siteUrl);
  if (!result.ok) {
    return fail(
      result.reason === "email_exists"
        ? "Questa email è già usata da un altro account."
        : "Non siamo riusciti a cambiare l'email. Riprova tra qualche istante.",
    );
  }
  return ok();
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  await requireUser(ROLES);
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  const result = await authService.updatePassword(parsed.data.password);
  if (!result.ok) {
    if (result.reason === "same_password") {
      return fail("La nuova password deve essere diversa da quella attuale.");
    }
    if (result.reason === "weak_password") {
      return fail("Questa password è troppo debole. Scegline una più lunga o meno comune.");
    }
    return fail("Non siamo riusciti a salvare la password. Riprova tra qualche istante.");
  }
  return ok();
}
