"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { requestPasswordResetAction } from "@/server/actions/auth.actions";
import {
  type PasswordRecoveryInput,
  passwordRecoverySchema,
} from "@/server/validation/auth.schema";

export function PasswordRecoveryForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordRecoveryInput>({
    resolver: zodResolver(passwordRecoverySchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await requestPasswordResetAction(values);
      if (result.ok) setSent(true);
      else setServerError(result.error);
    });
  });

  if (sent) {
    return (
      <FormAlert tone="success">
        Se l&apos;email corrisponde a un account, tra poco riceverai un link per scegliere una nuova
        password. Controlla anche nella posta indesiderata.
      </FormAlert>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
      <FormField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Invio in corso…" : "Inviami il link"}
      </Button>
    </form>
  );
}
