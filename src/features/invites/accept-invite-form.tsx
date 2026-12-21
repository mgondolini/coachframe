"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { AvatarPicker } from "@/components/avatar-picker";
import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { formatPhone } from "@/lib/phone";
import { acceptInviteAction } from "@/server/actions/invites.actions";
import { type AcceptInviteInput, acceptInviteSchema } from "@/server/validation/invites.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

type AcceptInviteFormProps = {
  token: string;
  /** Una coach invitata dal Team ha cellulare e testi un po' diversi. */
  audience: "client" | "staff";
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
};

/** Registrazione dal link di invito: dati del profilo, foto, email e password. */
export function AcceptInviteForm({
  token,
  audience,
  firstName,
  lastName,
  phone,
  email,
}: AcceptInviteFormProps) {
  const t = useTranslations("invite.activation");
  const tc = useTranslations("common.fields");
  const errorText = useErrorText();
  const [avatar, setAvatar] = useState<Blob | null>(null);
  const [avatarError, setAvatarError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInviteInput>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: {
      token,
      firstName,
      lastName,
      email,
      password: "",
      confirm: "",
      privacy: false,
    },
  });

  const onSubmit = handleSubmit(
    (values) => {
      setServerError(null);
      if (!avatar) {
        setAvatarError("validation.avatarRequired");
        return;
      }
      const formData = new FormData();
      for (const [key, value] of Object.entries(values)) formData.set(key, String(value));
      formData.set("avatar", new File([avatar], "avatar", { type: avatar.type }));
      startTransition(async () => {
        const result = await acceptInviteAction(formData);
        if (!result.ok) setServerError(result.error);
      });
    },
    () => {
      if (!avatar) setAvatarError("validation.avatarRequired");
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{errorText(serverError)}</FormAlert> : null}
      <input type="hidden" {...register("token")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="firstName"
          label={tc("firstName")}
          autoComplete="given-name"
          error={errors.firstName?.message}
          {...register("firstName")}
        />
        <FormField
          id="lastName"
          label={tc("lastName")}
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...register("lastName")}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">{tc("phone")}</Label>
        <Input id="phone" value={formatPhone(phone)} readOnly aria-describedby="phone-nota" />
        <p id="phone-nota" className="text-sm text-muted-foreground">
          {audience === "staff" ? t("staffPhoneHint") : t("phoneHint")}
        </p>
      </div>
      <AvatarPicker
        error={avatarError}
        onChange={(image) => {
          setAvatar(image);
          if (image) setAvatarError(undefined);
        }}
      />
      <FormField
        id="email"
        label={tc("email")}
        type="email"
        autoComplete="email"
        inputMode="email"
        hint={audience === "staff" ? t("staffEmailHint") : t("emailHint")}
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        id="password"
        label={tc("password")}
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
      <div className="flex flex-col gap-1">
        <div className="flex items-start gap-3">
          <input
            id="privacy"
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-brand"
            aria-invalid={errors.privacy ? true : undefined}
            aria-describedby={errors.privacy ? "privacy-errore" : undefined}
            {...register("privacy")}
          />
          <Label htmlFor="privacy" className="min-h-6 leading-snug font-normal">
            <span>
              {t.rich("privacy", {
                link: (chunks) => (
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener"
                    className="font-medium text-brand underline underline-offset-4"
                  >
                    {chunks}
                    <span className="sr-only"> {t("privacyNewTab")}</span>
                  </Link>
                ),
              })}
            </span>
          </Label>
        </div>
        {errors.privacy?.message ? (
          <p id="privacy-errore" className="text-sm font-medium text-destructive">
            {errorText(errors.privacy.message)}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
