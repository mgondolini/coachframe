"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { resetPasswordFromInviteAction } from "@/server/actions/invites.actions";
import {
  type InviteNewPasswordInput,
  inviteNewPasswordSchema,
} from "@/server/validation/invites.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

/** Nuova password dal link di WhatsApp (N-02): poi si entra subito. */
export function InvitePasswordForm({ token, email }: { token: string; email: string }) {
  const t = useTranslations("invite.password");
  const tc = useTranslations("common.fields");
  const errorText = useErrorText();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<InviteNewPasswordInput>({
    resolver: zodResolver(inviteNewPasswordSchema),
    defaultValues: { token, password: "", confirm: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await resetPasswordFromInviteAction(values);
      if (!result.ok) setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{errorText(serverError)}</FormAlert> : null}
      <input type="hidden" {...register("token")} />
      {/* Per i gestori di password: la nuova password è di questo account. */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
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
        label={tc("confirmPassword")}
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
