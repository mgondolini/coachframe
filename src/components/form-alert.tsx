import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormAlertProps = {
  tone: "error" | "success";
  children: ReactNode;
  className?: string;
};

/** Messaggio sopra un form: errore del server o conferma. Annunciato dallo screen reader. */
export function FormAlert({ tone, children, className }: FormAlertProps) {
  const Icon = tone === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-base",
        tone === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-brand/20 bg-secondary text-secondary-foreground",
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
