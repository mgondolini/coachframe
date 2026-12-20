"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Bell, BellOff, Flag, MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useErrorText } from "@/i18n/use-error-text";
import { CHAT_REPORT_REASON_MAX_LENGTH } from "@/lib/constants";
import {
  reportConversationAction,
  setConversationMutedAction,
} from "@/server/actions/chat.actions";
import { type ReportInput, type ReportOutput, reportSchema } from "@/server/validation/chat.schema";

import { notifyChatChanged } from "./chat-events";

type ConversationMenuProps = { conversationId: string; muted: boolean; canReport: boolean };

/** "Altre azioni" della chat (C-06): silenziare le notifiche e segnalare la chat allo staff. */
export function ConversationMenu({ conversationId, muted, canReport }: ConversationMenuProps) {
  const t = useTranslations("chat.menu");
  const errorText = useErrorText();
  const router = useRouter();
  const [isMuted, setMuted] = useState(muted);
  const [reporting, setReporting] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggleMuted() {
    const next = !isMuted;
    startTransition(async () => {
      const result = await setConversationMutedAction({ conversationId, muted: next });
      if (!result.ok) {
        toast.error(errorText(result.error) ?? "");
        return;
      }
      setMuted(next);
      toast.success(next ? t("mutedDone") : t("unmutedDone"));
      notifyChatChanged();
      router.refresh();
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            aria-label={t("label")}
            disabled={pending}
          >
            <MoreVertical aria-hidden className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem className="min-h-11 gap-3" onSelect={toggleMuted}>
            {isMuted ? <Bell aria-hidden /> : <BellOff aria-hidden />}
            {isMuted ? t("unmute") : t("mute")}
          </DropdownMenuItem>
          {canReport ? (
            <DropdownMenuItem className="min-h-11 gap-3" onSelect={() => setReporting(true)}>
              <Flag aria-hidden />
              {t("report")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {canReport ? (
        <ReportDialog
          conversationId={conversationId}
          open={reporting}
          onOpenChange={setReporting}
        />
      ) : null}
    </>
  );
}

function ReportDialog({
  conversationId,
  open,
  onOpenChange,
}: {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("chat.report");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReportInput, unknown, ReportOutput>({
    resolver: zodResolver(reportSchema),
    defaultValues: { conversationId, reason: "" },
  });
  const fieldId = `segnala-${conversationId}`;

  function handleOpenChange(next: boolean) {
    if (pending) return;
    onOpenChange(next);
    if (!next) {
      reset({ conversationId, reason: "" });
      setServerError(null);
    }
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await reportConversationAction(values);
      if (!result.ok) return setServerError(errorText(result.error) ?? null);
      toast.success(t("sent"));
      onOpenChange(false);
      reset({ conversationId, reason: "" });
    });
  });

  const reasonError = errorText(errors.reason?.message);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">{t("title")}</DialogTitle>
            <DialogDescription className="text-base">{t("description")}</DialogDescription>
          </DialogHeader>
          {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor={fieldId}>{t("reason")}</Label>
            <Textarea
              id={fieldId}
              rows={4}
              maxLength={CHAT_REPORT_REASON_MAX_LENGTH}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={`${fieldId}-nota`}
              {...register("reason")}
            />
            <p
              id={`${fieldId}-nota`}
              className={
                reasonError
                  ? "text-sm font-medium text-destructive"
                  : "text-sm text-muted-foreground"
              }
            >
              {reasonError ?? t("reasonHint")}
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" className="min-h-11" disabled={pending}>
                {tc("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" className="min-h-11" disabled={pending}>
              {pending ? tc("wait") : t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
