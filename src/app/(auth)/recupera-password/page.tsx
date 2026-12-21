import type { Metadata } from "next";
import Link from "next/link";

import { RequestTimeMarker } from "@/components/request-time-marker";
import { AuthHeading } from "@/features/auth/auth-heading";
import { PasswordRecoveryForm } from "@/features/auth/password-recovery-form";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("passwordRecovery") };
}

export default function PasswordRecoveryPage() {
  const t = useTranslations("auth.recovery");
  return (
    <>
      <AuthHeading title={t("title")} description={t("description")} />
      <PasswordRecoveryForm />
      <p className="text-center text-base text-muted-foreground">
        {t("noEmail")}{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-lg px-2 font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("backToLogin")}
        </Link>
      </p>
      <RequestTimeMarker />
    </>
  );
}
