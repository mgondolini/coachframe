"use client";

import { type ReactNode, useState } from "react";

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
import { useTranslations } from "next-intl";

type ConfirmButtonProps = {
  /** Contenuto del pulsante che apre la conferma. */
  children: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "default" | "outline" | "destructive" | "secondary" | "ghost";
  destructive?: boolean;
  pending: boolean;
  /** Pulsante non disponibile (es. coach con clienti assegnati). */
  disabled?: boolean;
  /** id del testo che spiega il pulsante o perché non è disponibile. */
  describedBy?: string;
  size?: "default" | "sm" | "icon";
  /** Nome del pulsante quando mostra solo un'icona. */
  ariaLabel?: string;
  onConfirm: (close: () => void) => void;
};

/** Pulsante per azioni importanti: chiede conferma in una modale prima di procedere. */
export function ConfirmButton({
  children,
  title,
  description,
  confirmLabel,
  variant = "outline",
  destructive = false,
  pending,
  disabled = false,
  describedBy,
  size = "default",
  ariaLabel,
  onConfirm,
}: ConfirmButtonProps) {
  const t = useTranslations("common.actions");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          disabled={pending || disabled}
          aria-describedby={describedBy}
          aria-label={ariaLabel}
        >
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{title}</DialogTitle>
          <DialogDescription className="text-base">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" disabled={pending}>
              {t("cancel")}
            </Button>
          </DialogClose>
          <Button
            type="button"
            size="lg"
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={() => onConfirm(() => setOpen(false))}
          >
            {pending ? t("wait") : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
