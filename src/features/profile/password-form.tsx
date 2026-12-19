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

export function PasswordForm() {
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
        setMessage({ tone: "success", text: "Password cambiata." });
        reset();
      } else {
        setMessage({ tone: "error", text: result.error });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="profilo-password"
          label="Nuova password"
          type="password"
          autoComplete="new-password"
          hint={`Almeno ${PASSWORD_MIN_LENGTH} caratteri.`}
          error={errors.password?.message}
          {...register("password")}
        />
        <FormField
          id="profilo-conferma"
          label="Ripeti la nuova password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register("confirm")}
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Salvataggio…" : "Cambia password"}
        </Button>
      </div>
    </form>
  );
}
