"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { updateNamesAction } from "@/server/actions/profile.actions";
import { type ProfileNamesInput, profileNamesSchema } from "@/server/validation/profile.schema";

export function NamesForm({ firstName, lastName }: { firstName: string; lastName: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileNamesInput>({
    resolver: zodResolver(profileNamesSchema),
    defaultValues: { firstName, lastName },
  });

  const onSubmit = handleSubmit((values) => {
    setMessage(null);
    startTransition(async () => {
      const result = await updateNamesAction(values);
      if (result.ok) {
        setMessage({ tone: "success", text: "Dati salvati." });
        router.refresh();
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
          id="profilo-nome"
          label="Nome"
          autoComplete="given-name"
          error={errors.firstName?.message}
          {...register("firstName")}
        />
        <FormField
          id="profilo-cognome"
          label="Cognome"
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...register("lastName")}
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Salvataggio…" : "Salva nome e cognome"}
        </Button>
      </div>
    </form>
  );
}
