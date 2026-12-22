"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail } from "@/lib/action-result";
import { ROLE_HOME } from "@/lib/constants";
import * as authService from "@/server/services/auth.service";
import * as invitesService from "@/server/services/invites.service";
import {
  acceptInviteSchema,
  avatarError,
  avatarUploadSchema,
  inviteNewPasswordSchema,
} from "@/server/validation/invites.schema";

/**
 * Registrazione dal link di invito (N-07). Pubblica per definizione: la protegge il token,
 * verificato sull'hash. Se va bene entra subito nella Home.
 */
export async function acceptInviteAction(formData: FormData): Promise<ActionResult> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
    privacy: formData.get("privacy") === "true",
  });
  if (!parsed.success) return fail("common.errors.invalidInput");

  const avatar = avatarUploadSchema.safeParse(formData.get("avatar"));
  if (!avatar.success) {
    return fail(avatarError(avatar.error.issues[0]?.message));
  }

  const result = await invitesService.acceptInvite({
    token: parsed.data.token,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    email: parsed.data.email,
    password: parsed.data.password,
    privacyAccepted: parsed.data.privacy,
    avatar: avatar.data,
    avatarType: avatar.data.type,
  });

  if (!result.ok) {
    switch (result.reason) {
      case "email_exists":
        return fail("invite.errors.emailTaken");
      case "weak_password":
        return fail("auth.errors.weakPassword");
      default:
        return fail("invite.errors.invalidLink");
    }
  }

  // Cliente nella sua Home, coach nell'area admin.
  const login = await authService.login(parsed.data.email, parsed.data.password);
  redirect(login.ok ? ROLE_HOME[login.role] : "/login");
}

/**
 * Nuova password dal link di WhatsApp (N-02): per chi l'ha dimenticata e non riceve email.
 * Se va bene entra subito nella Home.
 */
export async function resetPasswordFromInviteAction(input: unknown): Promise<ActionResult> {
  const parsed = inviteNewPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("common.errors.invalidInput");

  const result = await invitesService.resetPasswordWithInvite({
    token: parsed.data.token,
    password: parsed.data.password,
  });
  if (!result.ok) {
    return fail(
      result.reason === "weak_password" ? "auth.errors.weakPassword" : "invite.errors.invalidLink",
    );
  }

  const login = await authService.login(result.email, parsed.data.password);
  redirect(login.ok ? ROLE_HOME.client : "/login");
}
