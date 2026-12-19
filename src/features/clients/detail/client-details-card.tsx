"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ageOn } from "@/lib/clients";
import { formatBirthDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { updateClientDetailsAction } from "@/server/actions/clients.actions";
import {
  type ClientDetailsInput,
  type ClientDetailsOutput,
  clientDetailsSchema,
} from "@/server/validation/clients.schema";

import { DetailCard, DetailList } from "./detail-card";
import { useClientAction } from "./use-client-action";

type ClientDetailsCardProps = {
  clientId: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  emailEditable: boolean;
  birthDate: string | null;
};

/** "Dati del cliente" con "Modifica" (A-04). */
export function ClientDetailsCard(props: ClientDetailsCardProps) {
  const { firstName, lastName, phone, email, birthDate } = props;
  const birth = birthDate
    ? `${formatBirthDate(birthDate)} (${ageOn(birthDate, new Date())} anni)`
    : "—";

  return (
    <DetailCard title="Dati del cliente" aside={<EditDetailsDialog {...props} />}>
      <DetailList
        items={[
          { label: "Nome", value: firstName },
          { label: "Cognome", value: lastName || "—" },
          { label: "Cellulare", value: formatPhone(phone) },
          { label: "Email", value: email ?? "—" },
          { label: "Data di nascita", value: birth },
        ]}
      />
    </DetailCard>
  );
}

function EditDetailsDialog({
  clientId,
  firstName,
  lastName,
  phone,
  email,
  emailEditable,
  birthDate,
}: ClientDetailsCardProps) {
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { pending, run } = useClientAction();
  const defaultValues: ClientDetailsInput = {
    clientId,
    firstName,
    lastName,
    phone: formatPhone(phone),
    email: email ?? "",
    birthDate: birthDate ?? "",
  };
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientDetailsInput, unknown, ClientDetailsOutput>({
    resolver: zodResolver(clientDetailsSchema),
    defaultValues,
  });

  function handleOpenChange(next: boolean) {
    if (pending) return;
    if (next) reset(defaultValues);
    setServerError(null);
    setOpen(next);
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    run(() => updateClientDetailsAction(values), "Dati del cliente salvati.", {
      onDone: () => setOpen(false),
      onError: setServerError,
    });
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil aria-hidden data-icon="inline-start" />
          Modifica
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">Modifica i dati del cliente</DialogTitle>
            <DialogDescription className="text-base">
              Ogni modifica compare nello storico del percorso.
            </DialogDescription>
          </DialogHeader>
          {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
          <input type="hidden" {...register("clientId")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="detail-firstName"
              label="Nome"
              autoComplete="off"
              error={errors.firstName?.message}
              {...register("firstName")}
            />
            <FormField
              id="detail-lastName"
              label="Cognome"
              autoComplete="off"
              error={errors.lastName?.message}
              {...register("lastName")}
            />
          </div>
          <FormField
            id="detail-phone"
            label="Cellulare"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <FormField
            id="detail-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            readOnly={!emailEditable}
            hint={
              emailEditable
                ? undefined
                : "È l'email con cui il cliente entra: la cambia lui dal suo Profilo."
            }
            error={errors.email?.message}
            {...register("email")}
          />
          <FormField
            id="detail-birthDate"
            label="Data di nascita"
            type="date"
            min="1900-01-01"
            error={errors.birthDate?.message}
            {...register("birthDate")}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                Chiudi
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Salvataggio…" : "Salva"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
