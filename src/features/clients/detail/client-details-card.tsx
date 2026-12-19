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
import { dayToDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { updateClientDetailsAction } from "@/server/actions/clients.actions";
import {
  type ClientDetailsInput,
  type ClientDetailsOutput,
  clientDetailsSchema,
} from "@/server/validation/clients.schema";

import { DetailCard, DetailList } from "./detail-card";
import { useServerAction } from "@/components/use-server-action";
import { useFormatter, useTranslations } from "next-intl";

type ClientDetailsCardProps = {
  clientId: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  hasAccount: boolean;
  birthDate: string | null;
};

/** "Dati del cliente" con "Modifica" (A-04). */
export function ClientDetailsCard(props: ClientDetailsCardProps) {
  const { firstName, lastName, phone, email, birthDate } = props;
  const t = useTranslations("clients.details");
  const tc = useTranslations("common.fields");
  const format = useFormatter();
  const birth = birthDate
    ? t("birthDateValue", {
        date: format.dateTime(dayToDate(birthDate), "day"),
        age: ageOn(birthDate, new Date()),
      })
    : "—";

  return (
    <DetailCard title={t("title")} aside={<EditDetailsDialog {...props} />}>
      <DetailList
        items={[
          { label: tc("firstName"), value: firstName },
          { label: tc("lastName"), value: lastName || "—" },
          { label: tc("phone"), value: formatPhone(phone) },
          { label: tc("email"), value: email ?? "—" },
          { label: tc("birthDate"), value: birth },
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
  hasAccount,
  birthDate,
}: ClientDetailsCardProps) {
  const t = useTranslations("clients.details");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { pending, run } = useServerAction();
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
    run(() => updateClientDetailsAction(values), t("saved"), {
      onDone: () => setOpen(false),
      onError: setServerError,
    });
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil aria-hidden data-icon="inline-start" />
          {t("edit")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">{t("editTitle")}</DialogTitle>
            <DialogDescription className="text-base">{t("editDescription")}</DialogDescription>
          </DialogHeader>
          {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
          <input type="hidden" {...register("clientId")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="detail-firstName"
              label={tc("fields.firstName")}
              autoComplete="off"
              error={errors.firstName?.message}
              {...register("firstName")}
            />
            <FormField
              id="detail-lastName"
              label={tc("fields.lastName")}
              autoComplete="off"
              error={errors.lastName?.message}
              {...register("lastName")}
            />
          </div>
          <FormField
            id="detail-phone"
            label={tc("fields.phone")}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <FormField
            id="detail-email"
            label={tc("fields.email")}
            type="email"
            inputMode="email"
            autoComplete="off"
            hint={hasAccount ? t("emailLoginHint") : undefined}
            error={errors.email?.message}
            {...register("email")}
          />
          <FormField
            id="detail-birthDate"
            label={tc("fields.birthDate")}
            type="date"
            min="1900-01-01"
            error={errors.birthDate?.message}
            {...register("birthDate")}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                {tc("actions.close")}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? tc("actions.saving") : tc("actions.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
