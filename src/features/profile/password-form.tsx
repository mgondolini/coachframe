"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { changePasswordAction } from "@/server/actions/profile.actions";
import { type ResetPasswordInput, resetPasswordSchema } from "@/server/validation/auth.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

export function PasswordForm() {
  const t = useTranslations("profile.passwordForm");
  const tc = useTranslations("common.fields");
  const errorText = useErrorText();
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setMessage(null);
    startTransition(async () => {
      const result = await changePasswordAction(values);
      if (result.ok) {
        setMessage({ tone: "success", text: t("saved") });
        reset();
      } else {
        setMessage({ tone: "error", text: errorText(result.error) ?? "" });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="profilo-password"
          label={tc("newPassword")}
          type="password"
          autoComplete="new-password"
          hint={tc("passwordHint", { min: PASSWORD_MIN_LENGTH })}
          error={errors.password?.message}
          {...register("password")}
        />
        <FormField
          id="profilo-conferma"
          label={tc("confirmNewPassword")}
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register("confirm")}
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
