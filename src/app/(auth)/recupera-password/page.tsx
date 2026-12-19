import type { Metadata } from "next";
import Link from "next/link";

import { AuthHeading } from "@/features/auth/auth-heading";
import { PasswordRecoveryForm } from "@/features/auth/password-recovery-form";

export const metadata: Metadata = { title: "Password dimenticata" };

export default function PasswordRecoveryPage() {
  return (
    <>
      <AuthHeading
        title="Password dimenticata"
        description="Scrivi l'email del tuo account: ti mandiamo un link per sceglierne una nuova."
      />
      <PasswordRecoveryForm />
      <p className="text-center text-base text-muted-foreground">
        Non ricevi l&apos;email? Chiedi alla tua coach un nuovo link.{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-lg px-2 font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Torna all&apos;accesso
        </Link>
      </p>
    </>
  );
}
