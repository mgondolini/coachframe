"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Copy, Loader2, MessageCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useErrorText } from "@/i18n/use-error-text";
import { INVITE_VALIDITY_DAYS } from "@/lib/constants";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { createClientAction, createClientAndInviteAction } from "@/server/actions/clients.actions";
import {
  type AddClientInput,
  type AddClientOutput,
  addClientSchema,
} from "@/server/validation/clients.schema";

const EMPTY: AddClientInput = { firstName: "", lastName: "", phone: "", email: "" };

type Mode = "add" | "invite";

/** Cliente salvato con il link, ma WhatsApp non si è aperto: link da aprire o da copiare. */
type Blocked = { firstName: string; whatsAppUrl: string; inviteUrl: string };

/**
 * "Aggiungi cliente" (A-02, N-01…N-05): nome, cognome, cellulare ed email facoltativa.
 * "Aggiungi" crea il cliente "Da invitare"; "Aggiungi e invita" crea anche il link e apre
 * WhatsApp con il messaggio. La coach di riferimento è chi lo crea.
 */
export function AddClientDialog() {
  const t = useTranslations("clients.addDialog");
  const tc = useTranslations("common");
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const [submitting, setSubmitting] = useState<Mode | null>(null);
  const [pending, startTransition] = useTransition();
  // Blocca subito il secondo clic, prima che lo stato si aggiorni: un solo cliente.
  const busy = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<AddClientInput, unknown, AddClientOutput>({
    resolver: zodResolver(addClientSchema),
    defaultValues: EMPTY,
  });
  const saving = pending || submitting !== null;

  function close() {
    setOpen(false);
    setConfirmClose(false);
    reset(EMPTY);
    setServerError(null);
    setBlocked(null);
  }

  // Chiudi, Esc, clic fuori: con dati inseriti chiede prima conferma.
  function handleOpenChange(next: boolean) {
    if (next) {
      setOpen(true);
      return;
    }
    if (saving) return;
    if (isDirty && !blocked) {
      setConfirmClose(true);
      return;
    }
    close();
  }

  function showServerError(code: string) {
    setServerError(errorText(code) ?? null);
    // Dopo il render: l'avviso compare in cima e prende il focus.
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  function submit(mode: Mode) {
    return handleSubmit((values) => {
      if (busy.current) return;
      busy.current = true;
      setServerError(null);
      setSubmitting(mode);
      // Subito, nel gesto del clic: aperta dopo la risposta, il browser la bloccherebbe.
      const whatsApp = mode === "invite" ? prepareWhatsAppWindow() : null;
      startTransition(async () => {
        try {
          if (mode === "add") {
            const result = await createClientAction(values);
            if (!result.ok) return showServerError(result.error);
            toast.success(t("added", { name: result.data.firstName }));
            router.refresh();
            close();
            return;
          }

          const result = await createClientAndInviteAction(values);
          if (!result.ok) {
            whatsApp?.close();
            return showServerError(result.error);
          }
          router.refresh();
          if (whatsApp?.open(result.data.whatsAppUrl)) {
            toast.success(t("invited", { name: result.data.firstName }));
            close();
            return;
          }
          setBlocked(result.data);
        } finally {
          busy.current = false;
          setSubmitting(null);
        }
      });
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden data-icon="inline-start" />
          {t("open")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
        showCloseButton={!saving}
      >
        {blocked ? (
          <BlockedPanel blocked={blocked} onClose={close} />
        ) : (
          <form
            noValidate
            onSubmit={(event) => submit("invite")(event)}
            className="flex flex-col gap-5"
          >
            <DialogHeader>
              <DialogTitle className="text-lg">{t("title")}</DialogTitle>
              <DialogDescription className="text-base">
                {t("description", { days: INVITE_VALIDITY_DAYS })}
              </DialogDescription>
            </DialogHeader>
            {serverError ? (
              <div ref={alertRef} tabIndex={-1} className="outline-none">
                <FormAlert tone="error">{serverError}</FormAlert>
              </div>
            ) : null}
            <fieldset disabled={saving} className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  id="client-firstName"
                  label={tc("fields.firstName")}
                  autoComplete="off"
                  maxLength={50}
                  error={errors.firstName?.message}
                  {...register("firstName")}
                />
                <FormField
                  id="client-lastName"
                  label={tc("fields.lastName")}
                  autoComplete="off"
                  maxLength={50}
                  error={errors.lastName?.message}
                  {...register("lastName")}
                />
              </div>
              <FormField
                id="client-phone"
                label={tc("fields.phone")}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                hint={t("phoneHint")}
                error={errors.phone?.message}
                {...register("phone")}
              />
              <FormField
                id="client-email"
                label={t("emailLabel")}
                type="email"
                inputMode="email"
                autoComplete="off"
                hint={t("emailHint")}
                error={errors.email?.message}
                {...register("email")}
              />
            </fieldset>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={saving}
                onClick={() => handleOpenChange(false)}
              >
                {tc("actions.close")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={saving}
                aria-busy={submitting === "add" || undefined}
                onClick={(event) => submit("add")(event)}
              >
                {submitting === "add" ? (
                  <Loader2 aria-hidden data-icon="inline-start" className="animate-spin" />
                ) : null}
                {submitting === "add" ? t("adding") : t("add")}
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={saving}
                aria-busy={submitting === "invite" || undefined}
              >
                {submitting === "invite" ? (
                  <Loader2 aria-hidden data-icon="inline-start" className="animate-spin" />
                ) : (
                  <MessageCircle aria-hidden data-icon="inline-start" />
                )}
                {submitting === "invite" ? t("inviting") : t("addAndInvite")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>

      {/* Conferma di chiusura: una modale sopra l'altra, Esc torna al modulo. */}
      <Dialog open={confirmClose} onOpenChange={setConfirmClose}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-lg">{t("discardTitle")}</DialogTitle>
            <DialogDescription className="text-base">{t("discardDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              autoFocus
              onClick={() => setConfirmClose(false)}
            >
              {t("keepEditing")}
            </Button>
            <Button type="button" variant="destructive" size="lg" onClick={close}>
              {t("discard")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

function BlockedPanel({ blocked, onClose }: { blocked: Blocked; onClose: () => void }) {
  const t = useTranslations("clients.addDialog.blocked");
  const tc = useTranslations("common.actions");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(blocked.inviteUrl);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <CircleCheck aria-hidden className="size-6 text-brand" />
          <DialogTitle className="text-lg">{t("title", { name: blocked.firstName })}</DialogTitle>
        </div>
        <DialogDescription className="text-base">{t("description")}</DialogDescription>
      </DialogHeader>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" size="lg" onClick={onClose}>
          {tc("close")}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void copyLink()}>
          <Copy aria-hidden data-icon="inline-start" />
          {t("copyLink")}
        </Button>
        <Button size="lg" asChild>
          <a href={blocked.whatsAppUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden data-icon="inline-start" />
            {tc("openWhatsApp")}
          </a>
        </Button>
      </DialogFooter>
    </div>
  );
}
