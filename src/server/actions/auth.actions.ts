"use server";

import { redirect } from "next/navigation";

import { type ActionResult, fail, ok } from "@/lib/action-result";
import { LOGIN_PATH, resolvePostLoginPath } from "@/lib/auth/route-access";
import { ROLE_HOME } from "@/lib/constants";
import * as authService from "@/server/services/auth.service";
import {
  loginSchema,
  passwordRecoverySchema,
  resetPasswordSchema,
} from "@/server/validation/auth.schema";

const INVALID_INPUT = "Controlla i campi evidenziati e riprova.";

/** Accesso con email e password. Se va bene non ritorna: reindirizza all'area del ruolo. */
export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);

  const result = await authService.login(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return fail(
      result.reason === "disabled"
        ? "Questo account è disattivato. Per riattivarlo scrivi alla tua coach."
        : "Email o password non corretti.",
    );
  }

  redirect(resolvePostLoginPath(result.role, parsed.data.next));
}

/** Invia l'email per reimpostare la password. Risponde sempre allo stesso modo. */
export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = passwordRecoverySchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  await authService.requestPasswordReset(parsed.data.email, siteUrl);
  return ok();
}

/** Nuova password, con la sessione aperta dal link dell'email. */
export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const user = await authService.getCurrentUser();
  if (!user || user.status !== "active") {
    return fail("Il link non è più valido. Chiedi una nuova email per reimpostare la password.");
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return fail(INVALID_INPUT);

  const result = await authService.updatePassword(parsed.data.password);
  if (!result.ok) {
    switch (result.reason) {
      case "same_password":
        return fail("La nuova password deve essere diversa da quella attuale.");
      case "weak_password":
        return fail("Questa password è troppo debole. Scegline una più lunga o meno comune.");
      case "no_session":
        return fail(
          "Il link non è più valido. Chiedi una nuova email per reimpostare la password.",
        );
      default:
        return fail("Non siamo riusciti a salvare la password. Riprova tra qualche istante.");
    }
  }

  redirect(ROLE_HOME[user.role]);
}

export async function logoutAction(): Promise<void> {
  await authService.logout();
  redirect(LOGIN_PATH);
}
