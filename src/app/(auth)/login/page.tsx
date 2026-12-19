import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FormAlert } from "@/components/form-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthHeading } from "@/features/auth/auth-heading";
import { LoginForm } from "@/features/auth/login-form";
import { DISABLED_ERROR } from "@/lib/auth/route-access";
import { getAppName } from "@/server/services/settings.service";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("login") };
}

/** Errori passati dall'indirizzo (?errore=): valore nell'URL, testo in messages. */
const ERRORS = {
  [DISABLED_ERROR]: "accountDisabled",
  "link-non-valido": "linkInvalid",
} as const;

async function LoginTitle() {
  const [appName, t] = await Promise.all([getAppName(), getTranslations("auth.login")]);
  return <AuthHeading title={t("title", { appName })} description={t("description")} />;
}

async function LoginBody({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, errore } = await searchParams;
  const t = await getTranslations("auth.login.urlErrors");
  const errorKey =
    typeof errore === "string" && errore in ERRORS ? ERRORS[errore as keyof typeof ERRORS] : null;
  const errorMessage = errorKey ? t(errorKey) : undefined;
  return (
    <>
      {errorMessage ? <FormAlert tone="error">{errorMessage}</FormAlert> : null}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = useTranslations("auth.login");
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
          {t("forgotPassword")}
        </Link>
      </p>
    </>
  );
}
