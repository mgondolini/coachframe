"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS } from "@/lib/constants";
import { createClientAction } from "@/server/actions/clients.actions";
import type { StaffOption } from "@/server/services/clients.service";
import { type NewClientInput, newClientSchema } from "@/server/validation/clients.schema";

import { SendInviteButton } from "./send-invite-button";

type NewClientFormProps = {
  coaches: StaffOption[];
  defaultCoachId: string;
  /** Solo l'admin sceglie la coach di riferimento (ST-05). */
  canChooseCoach: boolean;
};

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-70 md:text-sm";

export function NewClientForm({ coaches, defaultCoachId, canChooseCoach }: NewClientFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; firstName: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewClientInput>({
    resolver: zodResolver(newClientSchema),
    defaultValues: { firstName: "", phone: "", coachId: defaultCoachId },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createClientAction(values);
      if (result.ok) setCreated(result.data);
      else setServerError(result.error);
    });
  });

  if (created) {
    return (
      <section className="flex max-w-xl flex-col gap-4 rounded-xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <CircleCheck aria-hidden className="size-6 text-brand" />
          <h2 className="text-lg font-semibold">{created.firstName} è tra i tuoi clienti</h2>
        </div>
        <p className="text-base text-muted-foreground">
          Ora invia il link personale su WhatsApp: vale 14 giorni e si usa una volta sola.
        </p>
        <div className="flex flex-wrap items-start gap-3">
          <SendInviteButton clientId={created.id} clientName={created.firstName} />
          <Button variant="outline" asChild>
            <Link href="/admin/clienti">Torna ai clienti</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-xl flex-col gap-5">
      {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
      <FormField
        id="firstName"
        label="Nome"
        autoComplete="off"
        error={errors.firstName?.message}
        {...register("firstName")}
      />
      <FormField
        id="phone"
        label="Cellulare"
        type="tel"
        autoComplete="off"
        inputMode="tel"
        hint="Il link di invito arriverà qui su WhatsApp."
        error={errors.phone?.message}
        {...register("phone")}
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="coachId">Coach di riferimento</Label>
        <select
          id="coachId"
          className={SELECT_CLASSES}
          disabled={!canChooseCoach}
          aria-describedby={canChooseCoach ? undefined : "coachId-nota"}
          {...register("coachId")}
        >
          {coaches.map((coach) => (
            <option key={coach.id} value={coach.id}>
              {coach.name} · {ROLE_LABELS[coach.role]}
            </option>
          ))}
        </select>
        {canChooseCoach ? null : (
          <p id="coachId-nota" className="text-sm text-muted-foreground">
            La coach di riferimento la sceglie l&apos;admin.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Salvataggio…" : "Crea cliente"}
        </Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/admin/clienti">Annulla</Link>
        </Button>
      </div>
    </form>
  );
}
