"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { resetPasswordAction } from "@/server/actions/auth.actions";
import { type ResetPasswordInput, resetPasswordSchema } from "@/server/validation/auth.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

export function ResetPasswordForm() {
  const t = useTranslations("auth.reset");
  const tc = useTranslations("common.fields");
  const errorText = useErrorText();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await resetPasswordAction(values);
      if (!result.ok) setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{errorText(serverError)}</FormAlert> : null}
      <FormField
        id="password"
        label={tc("newPassword")}
        type="password"
        autoComplete="new-password"
        hint={tc("passwordHint", { min: PASSWORD_MIN_LENGTH })}
        error={errors.password?.message}
        {...register("password")}
      />
      <FormField
        id="confirm"
        label={tc("confirmNewPassword")}
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...register("confirm")}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
