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

/** Nuova password dal link di WhatsApp (N-02): poi si entra subito. */
export function InvitePasswordForm({ token, email }: { token: string; email: string }) {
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
      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
      <input type="hidden" {...register("token")} />
      {/* Per i gestori di password: la nuova password è di questo account. */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <FormField
        id="password"
        label="Nuova password"
        type="password"
        autoComplete="new-password"
        hint={`Almeno ${PASSWORD_MIN_LENGTH} caratteri.`}
        error={errors.password?.message}
        {...register("password")}
      />
      <FormField
        id="confirm"
        label="Ripeti la password"
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...register("confirm")}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Salvataggio…" : "Salva ed entra"}
      </Button>
    </form>
  );
}
