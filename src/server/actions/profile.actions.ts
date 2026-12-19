"use server";

import { revalidatePath } from "next/cache";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { ROLES, STAFF_ROLES } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import * as authService from "@/server/services/auth.service";
import * as profileService from "@/server/services/profile.service";
import { avatarUploadSchema } from "@/server/validation/invites.schema";
import {
  changeEmailSchema,
  changePasswordSchema,
  profileNamesSchema,
  staffPhoneSchema,
} from "@/server/validation/profile.schema";
import { avatarError } from "@/server/validation/invites.schema";

const INVALID_INPUT = "common.errors.invalidInput";

/** Nome e foto compaiono nel menu di entrambe le aree. */
function revalidateProfile() {
  revalidatePath("/app", "layout");
  revalidatePath("/admin", "layout");
}

export async function updateNamesAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = profileNamesSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  await profileService.updateNames(user, parsed.data.firstName, parsed.data.lastName);
  revalidateProfile();
  return ok();
}

export async function updateAvatarAction(formData: FormData): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const avatar = avatarUploadSchema.safeParse(formData.get("avatar"));
  if (!avatar.success) {
    return fail(avatarError(avatar.error.issues[0]?.message));
  }
  await profileService.replaceAvatar(user, avatar.data, avatar.data.type);
  revalidateProfile();
  return ok();
}

export async function changeEmailAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(ROLES);
  const parsed = changeEmailSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  if (parsed.data.email.toLowerCase() === user.email.toLowerCase()) {
    return fail("profile.errors.sameEmail");
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const result = await profileService.changeEmail(parsed.data.email, siteUrl);
  if (!result.ok) {
    return fail(
      result.reason === "email_exists"
        ? "common.errors.emailTaken"
        : "profile.errors.emailNotChanged",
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
      return fail("auth.errors.samePassword");
    }
    if (result.reason === "weak_password") return fail("auth.errors.weakPassword");
    return fail("auth.errors.passwordNotSaved");
  }
  return ok();
}

/** Cellulare dello staff: lo usa il link "Chiedi alla coach" dei clienti (V-03). */
export async function updatePhoneAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser(STAFF_ROLES);
  const parsed = staffPhoneSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);
  await profileService.updatePhone(user, parsed.data.phone);
  revalidatePath("/admin/profilo");
  return ok();
}
