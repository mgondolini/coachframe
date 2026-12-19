import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useErrorText } from "@/i18n/use-error-text";

type FormFieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  /** Codice d'errore del campo (chiave dei testi): lo legge anche lo screen reader. */
  error?: string;
  hint?: string;
};

/** Etichetta, campo e messaggio di errore collegati per l'accessibilità. */
export function FormField({ id, label, error: errorCode, hint, ...inputProps }: FormFieldProps) {
  const errorText = useErrorText();
  const error = errorText(errorCode);
  const hintId = hint ? `${id}-suggerimento` : undefined;
  const errorId = error ? `${id}-errore` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
