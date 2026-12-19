"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { changeEmailAction } from "@/server/actions/profile.actions";
import { type ChangeEmailInput, changeEmailSchema } from "@/server/validation/profile.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

export function EmailForm({ currentEmail }: { currentEmail: string }) {
  const t = useTranslations("profile.emailForm");
  const errorText = useErrorText();
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangeEmailInput>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setMessage(null);
    startTransition(async () => {
      const result = await changeEmailAction(values);
      setMessage(
        result.ok
          ? {
              tone: "success",
              text: t("sent", { email: values.email, currentEmail }),
            }
          : { tone: "error", text: errorText(result.error) ?? "" },
      );
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <p className="text-base">
        {t.rich("current", {
          email: currentEmail,
          value: (chunks) => <span className="font-medium break-all">{chunks}</span>,
        })}
      </p>
      <FormField
        id="profilo-email"
        label={t("label")}
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
