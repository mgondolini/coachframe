import type { Metadata } from "next";

import { RequestTimeMarker } from "@/components/request-time-marker";
import { AuthHeading } from "@/features/auth/auth-heading";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("resetPassword") };
}

/** Si apre dal link dell'email: il proxy la mostra solo con la sessione aperta dal link. */
export default function ResetPasswordPage() {
  const t = useTranslations("auth.reset");
  return (
    <>
      <AuthHeading title={t("title")} />
      <ResetPasswordForm />
      <RequestTimeMarker />
    </>
  );
}
