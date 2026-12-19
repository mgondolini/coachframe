import type { Metadata } from "next";

import { AuthHeading } from "@/features/auth/auth-heading";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";

export const metadata: Metadata = { title: "Nuova password" };

/** Si apre dal link dell'email: il proxy la mostra solo con la sessione aperta dal link. */
export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="Scegli una nuova password" />
      <ResetPasswordForm />
    </>
  );
}
