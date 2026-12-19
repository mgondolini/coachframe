"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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

type AcceptInviteFormProps = {
  token: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
};

/** Registrazione dal link di invito: dati del profilo, foto, email e password. */
export function AcceptInviteForm({
  token,
  firstName,
  lastName,
  phone,
  email,
}: AcceptInviteFormProps) {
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
    defaultValues: { token, firstName, lastName, email, password: "", confirm: "" },
  });

  const onSubmit = handleSubmit(
    (values) => {
      setServerError(null);
      if (!avatar) {
        setAvatarError("Aggiungi l'immagine del profilo.");
        return;
      }
      const formData = new FormData();
      for (const [key, value] of Object.entries(values)) formData.set(key, value);
      formData.set("avatar", new File([avatar], "avatar", { type: avatar.type }));
      startTransition(async () => {
        const result = await acceptInviteAction(formData);
        if (!result.ok) setServerError(result.error);
      });
    },
    () => {
      if (!avatar) setAvatarError("Aggiungi l'immagine del profilo.");
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
      <input type="hidden" {...register("token")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="firstName"
          label="Nome"
          autoComplete="given-name"
          error={errors.firstName?.message}
          {...register("firstName")}
        />
        <FormField
          id="lastName"
          label="Cognome"
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...register("lastName")}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Cellulare</Label>
        <Input id="phone" value={formatPhone(phone)} readOnly aria-describedby="phone-nota" />
        <p id="phone-nota" className="text-sm text-muted-foreground">
          L&apos;ha inserito la tua coach: per cambiarlo scrivile.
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
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        hint="La userai per entrare e per recuperare la password. Se serve, correggila."
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        id="password"
        label="Password"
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
        {pending ? "Attivazione in corso…" : "Attiva il mio account"}
      </Button>
    </form>
  );
}
