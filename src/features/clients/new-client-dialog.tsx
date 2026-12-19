"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, MessageCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
import { Label } from "@/components/ui/label";
import { INVITE_VALIDITY_DAYS } from "@/lib/constants";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { createClientAndInviteAction } from "@/server/actions/clients.actions";
import type { StaffOption } from "@/server/services/clients.service";
import { type NewClientInput, newClientSchema } from "@/server/validation/clients.schema";
import { useTranslations } from "next-intl";
import { useErrorText } from "@/i18n/use-error-text";

type NewClientDialogProps = {
  coaches: StaffOption[];
  defaultCoachId: string;
  /** Solo l'admin sceglie la coach di riferimento (ST-05). */
  canChooseCoach: boolean;
};

/** Cliente salvato ma WhatsApp non aperto: link da aprire a mano, o da rimandare dalla lista. */
type Saved = { firstName: string; whatsAppUrl: string | null };

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-70 md:text-sm";

/**
 * "Invita cliente" (A-02, N-01): nome, cognome, cellulare ed email in una modale.
 * "Invita" crea il cliente, genera il link e apre WhatsApp con il messaggio.
 */
export function NewClientDialog({ coaches, defaultCoachId, canChooseCoach }: NewClientDialogProps) {
  const t = useTranslations("clients.newClient");
  const tc = useTranslations("common");
  const tRoles = useTranslations("team.roles");
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [pending, startTransition] = useTransition();
  const defaultValues: NewClientInput = {
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    coachId: defaultCoachId,
  };
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewClientInput>({ resolver: zodResolver(newClientSchema), defaultValues });

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      reset(defaultValues);
      setServerError(null);
      setSaved(null);
    }
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    // Subito, mentre il clic dell'utente vale ancora come gesto: niente popup bloccato.
    const whatsApp = prepareWhatsAppWindow();
    startTransition(async () => {
      const result = await createClientAndInviteAction(values);
      if (!result.ok) {
        whatsApp.close();
        setServerError(result.error);
        return;
      }
      router.refresh();
      const { firstName, whatsAppUrl } = result.data;
      if (whatsAppUrl && whatsApp.open(whatsAppUrl)) {
        toast.success(t("created", { name: firstName }));
        handleOpenChange(false);
        return;
      }
      if (!whatsAppUrl) whatsApp.close();
      setSaved({ firstName, whatsAppUrl });
    });
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden data-icon="inline-start" />
          {t("open")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {saved ? (
          <SavedPanel saved={saved} />
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle className="text-lg">{t("title")}</DialogTitle>
              <DialogDescription className="text-base">
                {t("description", { days: INVITE_VALIDITY_DAYS })}
              </DialogDescription>
            </DialogHeader>
            {serverError ? <FormAlert tone="error">{errorText(serverError)}</FormAlert> : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                id="firstName"
                label={tc("fields.firstName")}
                autoComplete="off"
                error={errors.firstName?.message}
                {...register("firstName")}
              />
              <FormField
                id="lastName"
                label={tc("fields.lastName")}
                autoComplete="off"
                error={errors.lastName?.message}
                {...register("lastName")}
              />
            </div>
            <FormField
              id="phone"
              label={tc("fields.phone")}
              type="tel"
              autoComplete="off"
              inputMode="tel"
              hint={t("phoneHint")}
              error={errors.phone?.message}
              {...register("phone")}
            />
            <FormField
              id="email"
              label={tc("fields.email")}
              type="email"
              autoComplete="off"
              inputMode="email"
              hint={t("emailHint")}
              error={errors.email?.message}
              {...register("email")}
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor="coachId">{t("coach")}</Label>
              <select
                id="coachId"
                className={SELECT_CLASSES}
                disabled={!canChooseCoach}
                aria-describedby={canChooseCoach ? undefined : "coachId-nota"}
                {...register("coachId")}
              >
                {coaches.map((coach) => (
                  <option key={coach.id} value={coach.id}>
                    {t("coachOption", {
                      name: coach.name || tc("unnamed"),
                      role: tRoles(coach.role),
                    })}
                  </option>
                ))}
              </select>
              {canChooseCoach ? null : (
                <p id="coachId-nota" className="text-sm text-muted-foreground">
                  {t("coachAdminOnly")}
                </p>
              )}
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" size="lg" disabled={pending}>
                  {tc("actions.close")}
                </Button>
              </DialogClose>
              <Button type="submit" size="lg" disabled={pending}>
                <MessageCircle aria-hidden data-icon="inline-start" />
                {pending ? t("submitting") : t("submit")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SavedPanel({ saved }: { saved: Saved }) {
  const t = useTranslations("clients.newClient.saved");
  const tc = useTranslations("common.actions");
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <CircleCheck aria-hidden className="size-6 text-brand" />
          <DialogTitle className="text-lg">{t("title", { name: saved.firstName })}</DialogTitle>
        </div>
        <DialogDescription className="text-base">
          {saved.whatsAppUrl ? t("popupBlocked") : t("linkNotReady")}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            {tc("close")}
          </Button>
        </DialogClose>
        {saved.whatsAppUrl ? (
          <Button size="lg" asChild>
            <a href={saved.whatsAppUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden data-icon="inline-start" />
              {tc("openWhatsApp")}
            </a>
          </Button>
        ) : null}
      </DialogFooter>
    </div>
  );
}
