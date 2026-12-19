"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MessageCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
import { useErrorText } from "@/i18n/use-error-text";
import { INVITE_VALIDITY_DAYS, STAFF_ROLE_VALUES } from "@/lib/constants";
import { prepareWhatsAppWindow } from "@/lib/whatsapp-window";
import { inviteCoachAction } from "@/server/actions/team.actions";
import { type InviteCoachInput, inviteCoachSchema } from "@/server/validation/team.schema";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

const DEFAULT_VALUES: InviteCoachInput = { firstName: "", lastName: "", phone: "", role: "coach" };

/**
 * "Invita una coach" (A-14): nome, cognome, cellulare e ruolo. "Invia invito su WhatsApp"
 * crea l'invito e apre WhatsApp con il messaggio, come per i clienti.
 */
export function InviteCoachDialog() {
  const t = useTranslations("team.invite");
  const tc = useTranslations("common");
  const tRoles = useTranslations("team.invite.roleOptions");
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteCoachInput>({
    resolver: zodResolver(inviteCoachSchema),
    defaultValues: DEFAULT_VALUES,
  });

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      reset(DEFAULT_VALUES);
      setServerError(null);
      setBlockedUrl(null);
    }
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    // Subito, mentre il clic vale ancora come gesto: niente popup bloccato.
    const whatsApp = prepareWhatsAppWindow();
    startTransition(async () => {
      const result = await inviteCoachAction(values);
      if (!result.ok) {
        whatsApp.close();
        setServerError(errorText(result.error) ?? null);
        return;
      }
      router.refresh();
      if (whatsApp.open(result.data.whatsAppUrl)) {
        toast.success(t("sent", { name: result.data.firstName }));
        handleOpenChange(false);
        return;
      }
      setBlockedUrl(result.data.whatsAppUrl);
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
        {blockedUrl ? (
          <div className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle className="text-lg">{t("blockedTitle")}</DialogTitle>
              <DialogDescription className="text-base">{t("blockedDescription")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" size="lg">
                  {tc("actions.close")}
                </Button>
              </DialogClose>
              <Button size="lg" asChild>
                <a href={blockedUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden data-icon="inline-start" />
                  {tc("actions.openWhatsApp")}
                </a>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <DialogHeader>
              <DialogTitle className="text-lg">{t("title")}</DialogTitle>
              <DialogDescription className="text-base">
                {t("description", { days: INVITE_VALIDITY_DAYS })}
              </DialogDescription>
            </DialogHeader>
            {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                id="coach-firstName"
                label={tc("fields.firstName")}
                autoComplete="off"
                error={errors.firstName?.message}
                {...register("firstName")}
              />
              <FormField
                id="coach-lastName"
                label={tc("fields.lastName")}
                autoComplete="off"
                error={errors.lastName?.message}
                {...register("lastName")}
              />
            </div>
            <FormField
              id="coach-phone"
              label={tc("fields.phone")}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              hint={t("phoneHint")}
              error={errors.phone?.message}
              {...register("phone")}
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor="coach-role">{t("role")}</Label>
              <select
                id="coach-role"
                className={SELECT_CLASSES}
                aria-describedby="coach-role-nota"
                {...register("role")}
              >
                {STAFF_ROLE_VALUES.map((role) => (
                  <option key={role} value={role}>
                    {tRoles(role)}
                  </option>
                ))}
              </select>
              <p id="coach-role-nota" className="text-sm text-muted-foreground">
                {t("roleHint")}
              </p>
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
