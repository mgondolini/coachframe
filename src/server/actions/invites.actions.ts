"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail } from "@/lib/action-result";
import { INVALID_INVITE_MESSAGE } from "@/lib/constants";
import * as authService from "@/server/services/auth.service";
import * as invitesService from "@/server/services/invites.service";
import { acceptInviteSchema, avatarUploadSchema } from "@/server/validation/invites.schema";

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
  });
  if (!parsed.success) return fail("Controlla i campi evidenziati e riprova.");

  const avatar = avatarUploadSchema.safeParse(formData.get("avatar"));
  if (!avatar.success) {
    return fail(avatar.error.issues[0]?.message ?? "Controlla l'immagine del profilo.");
  }

  const result = await invitesService.acceptInvite({
    token: parsed.data.token,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    email: parsed.data.email,
    password: parsed.data.password,
    avatar: avatar.data,
    avatarType: avatar.data.type,
  });

  if (!result.ok) {
    switch (result.reason) {
      case "email_exists":
        return fail("Questa email è già usata da un altro account. Usane un'altra.");
      case "weak_password":
        return fail("Questa password è troppo debole. Scegline una più lunga o meno comune.");
      default:
        return fail(INVALID_INVITE_MESSAGE);
    }
  }

  const login = await authService.login(parsed.data.email, parsed.data.password);
  redirect(login.ok ? "/app" : "/login");
}
