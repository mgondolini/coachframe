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
import { ROLE_LABELS } from "@/lib/constants";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { createClientAndInviteAction } from "@/server/actions/clients.actions";
import type { StaffOption } from "@/server/services/clients.service";
import { type NewClientInput, newClientSchema } from "@/server/validation/clients.schema";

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
        toast.success(`${firstName} è tra i tuoi clienti: invia il link da WhatsApp.`);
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
          Invita cliente
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {saved ? (
          <SavedPanel saved={saved} />
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle className="text-lg">Invita cliente</DialogTitle>
              <DialogDescription className="text-base">
                Con &quot;Invita&quot; si apre WhatsApp con il link personale: vale 14 giorni e si
                usa una volta sola.
              </DialogDescription>
            </DialogHeader>
            {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                id="firstName"
                label="Nome"
                autoComplete="off"
                error={errors.firstName?.message}
                {...register("firstName")}
              />
              <FormField
                id="lastName"
                label="Cognome"
                autoComplete="off"
                error={errors.lastName?.message}
                {...register("lastName")}
              />
            </div>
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
            <FormField
              id="email"
              label="Email"
              type="email"
              autoComplete="off"
              inputMode="email"
              hint="Il cliente la ritrova nella registrazione e può correggerla."
              error={errors.email?.message}
              {...register("email")}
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
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" size="lg" disabled={pending}>
                  Chiudi
                </Button>
              </DialogClose>
              <Button type="submit" size="lg" disabled={pending}>
                <MessageCircle aria-hidden data-icon="inline-start" />
                {pending ? "Preparazione…" : "Invita"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SavedPanel({ saved }: { saved: Saved }) {
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <CircleCheck aria-hidden className="size-6 text-brand" />
          <DialogTitle className="text-lg">{saved.firstName} è tra i tuoi clienti</DialogTitle>
        </div>
        <DialogDescription className="text-base">
          {saved.whatsAppUrl
            ? "Il browser ha bloccato l'apertura di WhatsApp: aprilo da qui per inviare il link."
            : "Il link di invito non è pronto: invialo dalla lista dei clienti."}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Chiudi
          </Button>
        </DialogClose>
        {saved.whatsAppUrl ? (
          <Button size="lg" asChild>
            <a href={saved.whatsAppUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden data-icon="inline-start" />
              Apri WhatsApp
            </a>
          </Button>
        ) : null}
      </DialogFooter>
    </div>
  );
}
