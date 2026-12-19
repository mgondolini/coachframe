"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { changeEmailAction } from "@/server/actions/profile.actions";
import { type ChangeEmailInput, changeEmailSchema } from "@/server/validation/profile.schema";

export function EmailForm({ currentEmail }: { currentEmail: string }) {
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
              text: `Ti abbiamo mandato un link a ${values.email}: aprilo per confermare. Fino ad allora entri con ${currentEmail}.`,
            }
          : { tone: "error", text: result.error },
      );
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      <p className="text-base">
        Email attuale: <span className="font-medium break-all">{currentEmail}</span>
      </p>
      <FormField
        id="profilo-email"
        label="Nuova email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Invio…" : "Cambia email"}
        </Button>
      </div>
    </form>
  );
}
