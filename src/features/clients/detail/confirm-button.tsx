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
  variant?: "default" | "outline" | "destructive" | "secondary";
  destructive?: boolean;
  pending: boolean;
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
  onConfirm,
}: ConfirmButtonProps) {
  const t = useTranslations("common.actions");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button type="button" variant={variant} disabled={pending}>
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
