import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FormAlert } from "@/components/form-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthHeading } from "@/features/auth/auth-heading";
import { LoginForm } from "@/features/auth/login-form";
import { DISABLED_ERROR } from "@/lib/auth/route-access";
import { getAppName } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Accedi" };

const ERRORS: Record<string, string> = {
  [DISABLED_ERROR]: "Questo account è disattivato. Per riattivarlo scrivi alla tua coach.",
  "link-non-valido":
    "Il link non è valido o è scaduto. Chiedi una nuova email per reimpostare la password.",
};

async function LoginTitle() {
  const appName = await getAppName();
  return <AuthHeading title={`Accedi a ${appName}`} description="Entra con email e password." />;
}

async function LoginBody({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, errore } = await searchParams;
  const errorMessage = typeof errore === "string" ? ERRORS[errore] : undefined;
  return (
    <>
      {errorMessage ? <FormAlert tone="error">{errorMessage}</FormAlert> : null}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-16 w-full" />}>
        <LoginTitle />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-56 w-full" />}>
        <LoginBody searchParams={searchParams} />
      </Suspense>
      <p className="text-center text-base">
        <Link
          href="/recupera-password"
          className="inline-flex min-h-11 items-center rounded-lg px-2 font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Password dimenticata?
        </Link>
      </p>
    </>
  );
}
